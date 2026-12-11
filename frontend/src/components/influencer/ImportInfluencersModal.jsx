import { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";

import { createInfluencerApi } from "../../services/influencerApi";
import { influencerSchema } from "../validations/influencerSchema";

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB
const MAX_ROWS = 500;
const ALLOWED_EXTENSIONS = ["csv", "xlsx", "xls"];

// File ke header -> internal field
const HEADER_ALIASES = {
    name: "name",
    influencername: "name",
    email: "email",
    emailaddress: "email",
    contactnumber: "contactNumber",
    contact: "contactNumber",
    phone: "contactNumber",
    phonenumber: "contactNumber",
    mobile: "contactNumber",
    mobilenumber: "contactNumber",
};

const REQUIRED_FIELDS = ["name", "email", "contactNumber"];

const normalizeHeader = (value) =>
    String(value || "")
        .toLowerCase()
        .replace(/[^a-z]/g, "");

function downloadTemplate() {
    const csv =
        "Name,Email,Contact Number\n" +
        "John Doe,john@example.com,9876543210\n";

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "influencer-import-template.csv";
    link.click();

    URL.revokeObjectURL(url);
}

export default function ImportInfluencersModal({
    existingInfluencers = [],
    onClose,
    onImported,
}) {
    const fileInputRef = useRef(null);

    const [fileName, setFileName] = useState("");
    const [rows, setRows] = useState([]);
    const [fileError, setFileError] = useState("");
    const [importing, setImporting] = useState(false);
    const [progress, setProgress] = useState(0);
    const [result, setResult] = useState(null);

    const existingEmails = useMemo(
        () =>
            new Set(
                existingInfluencers.map((item) =>
                    String(item.email || "").toLowerCase()
                )
            ),
        [existingInfluencers]
    );

    const validRows = rows.filter((row) => row.errors.length === 0);
    const invalidCount = rows.length - validRows.length;

    // ----------------------------------------
    // READ + VALIDATE FILE
    // ----------------------------------------
    const handleFile = async (event) => {
        const file = event.target.files?.[0];

        setRows([]);
        setResult(null);
        setFileError("");
        setFileName("");

        if (!file) return;

        const extension = file.name.split(".").pop().toLowerCase();

        if (!ALLOWED_EXTENSIONS.includes(extension)) {
            setFileError("Only .csv, .xlsx or .xls files are allowed.");
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            setFileError("File is too large. Maximum size is 2 MB.");
            return;
        }

        try {
            const buffer = await file.arrayBuffer();
            const workbook = XLSX.read(buffer, { type: "array" });
            const sheet = workbook.Sheets[workbook.SheetNames[0]];

            if (!sheet) {
                setFileError("The file has no data.");
                return;
            }

            const rawRows = XLSX.utils.sheet_to_json(sheet, {
                defval: "",
                raw: false, // phone number text hi rahe
            });

            if (rawRows.length === 0) {
                setFileError("The file has no data rows.");
                return;
            }

            if (rawRows.length > MAX_ROWS) {
                setFileError(`Maximum ${MAX_ROWS} rows allowed per import.`);
                return;
            }

            // Header mapping
            const headerMap = {};

            Object.keys(rawRows[0]).forEach((header) => {
                const field = HEADER_ALIASES[normalizeHeader(header)];
                if (field && !headerMap[field]) headerMap[field] = header;
            });

            const missing = REQUIRED_FIELDS.filter(
                (field) => !headerMap[field]
            );

            if (missing.length > 0) {
                setFileError(
                    "Invalid format. Required columns: Name, Email, Contact Number."
                );
                return;
            }

            // Row validation
            const seenEmails = new Set();

            const parsedRows = rawRows.map((raw, index) => {
                const data = {
                    name: String(raw[headerMap.name] ?? "").trim(),
                    email: String(raw[headerMap.email] ?? "").trim(),
                    contactNumber: String(
                        raw[headerMap.contactNumber] ?? ""
                    ).trim(),
                    status: "Active",
                };

                const errors = [];
                const parsed = influencerSchema.safeParse(data);

                if (!parsed.success) {
                    parsed.error.issues.forEach((issue) => {
                        if (!errors.includes(issue.message)) {
                            errors.push(issue.message);
                        }
                    });
                }

                const emailKey = data.email.toLowerCase();

                if (emailKey) {
                    if (existingEmails.has(emailKey)) {
                        errors.push("Email already exists");
                    } else if (seenEmails.has(emailKey)) {
                        errors.push("Duplicate email in file");
                    }
                    seenEmails.add(emailKey);
                }

                return {
                    line: index + 2, // header = line 1
                    data: parsed.success ? parsed.data : data,
                    errors,
                };
            });

            setFileName(file.name);
            setRows(parsedRows);
        } catch (error) {
            console.error("Import file error:", error);
            setFileError("Unable to read this file. Please check the format.");
        }
    };

    // ----------------------------------------
    // IMPORT VALID ROWS
    // ----------------------------------------
    const handleImport = async () => {
        if (importing || validRows.length === 0) return;

        setImporting(true);
        setProgress(0);

        const failed = [];
        let created = 0;

        for (const row of validRows) {
            try {
                await createInfluencerApi(row.data);
                created += 1;
            } catch (error) {
                const backendMessage =
                    error.errors && typeof error.errors === "object"
                        ? Object.values(error.errors).join(", ")
                        : error.message;

                failed.push({
                    line: row.line,
                    email: row.data.email,
                    message: backendMessage || "Failed to create influencer.",
                });
            }

            setProgress((current) => current + 1);
        }

        setImporting(false);
        setResult({ created, failed, skipped: invalidCount });

        if (created > 0) onImported();
    };

    return (
        <div
            className="influencer-modal-overlay"
            onClick={() => !importing && onClose()}
        >
            <div
                className="influencer-modal import-modal"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="influencer-modal-header">
                    <h3>Import Influencers</h3>

                    <button
                        type="button"
                        className="modal-close-btn"
                        onClick={onClose}
                        disabled={importing}
                    >
                        ×
                    </button>
                </div>

                {/* FORMAT HELP */}
                <div className="import-help">
                    <p>
                        Upload a <strong>.csv</strong> or <strong>.xlsx</strong>{" "}
                        file with these columns:
                    </p>

                    <code>Name | Email | Contact Number</code>

                    <button
                        type="button"
                        className="import-link-btn"
                        onClick={downloadTemplate}
                    >
                        Download sample template
                    </button>
                </div>

                {/* FILE PICKER */}
                {!result && (
                    <div className="influencer-form-group">
                        <label>Select file</label>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".csv,.xlsx,.xls"
                            onChange={handleFile}
                            disabled={importing}
                        />

                        {fileError && (
                            <span className="field-error">{fileError}</span>
                        )}
                    </div>
                )}

                {/* PREVIEW */}
                {rows.length > 0 && !result && (
                    <>
                        <div className="import-summary">
                            <span>{fileName}</span>
                            <span className="import-ok">
                                {validRows.length} valid
                            </span>
                            <span className="import-bad">
                                {invalidCount} with errors
                            </span>
                        </div>

                        <div className="import-table-wrap">
                            <table className="influencer-table import-table">
                                <thead>
                                    <tr>
                                        <th>Row</th>
                                        <th>Name</th>
                                        <th>Email</th>
                                        <th>Contact</th>
                                        <th>Result</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {rows.map((row) => (
                                        <tr
                                            key={row.line}
                                            className={
                                                row.errors.length
                                                    ? "import-row-error"
                                                    : ""
                                            }
                                        >
                                            <td>{row.line}</td>
                                            <td>{row.data.name}</td>
                                            <td>{row.data.email}</td>
                                            <td>{row.data.contactNumber}</td>
                                            <td>
                                                {row.errors.length ? (
                                                    <span className="import-bad">
                                                        {row.errors.join(", ")}
                                                    </span>
                                                ) : (
                                                    <span className="import-ok">
                                                        OK
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}

                {/* RESULT */}
                {result && (
                    <div className="import-result">
                        <p className="import-ok">
                            {result.created} influencer(s) imported.
                        </p>

                        {result.skipped > 0 && (
                            <p>{result.skipped} invalid row(s) skipped.</p>
                        )}

                        {result.failed.length > 0 && (
                            <>
                                <p className="import-bad">
                                    {result.failed.length} failed:
                                </p>
                                <ul>
                                    {result.failed.map((item) => (
                                        <li key={item.line}>
                                            Row {item.line} ({item.email}):{" "}
                                            {item.message}
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                    </div>
                )}

                {/* ACTIONS */}
                <div className="influencer-modal-actions">
                    <button
                        type="button"
                        className="cancel-btn"
                        onClick={onClose}
                        disabled={importing}
                    >
                        {result ? "Close" : "Cancel"}
                    </button>

                    {!result && (
                        <button
                            type="button"
                            className="save-btn"
                            onClick={handleImport}
                            disabled={importing || validRows.length === 0}
                        >
                            {importing
                                ? `Importing ${progress}/${validRows.length}...`
                                : `Import ${validRows.length} valid row(s)`}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}