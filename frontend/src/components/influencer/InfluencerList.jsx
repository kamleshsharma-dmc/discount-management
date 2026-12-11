
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    fetchInfluencersApi,
    createInfluencerApi,
    updateInfluencerApi,
    updateInfluencerStatusApi,
} from "../../services/influencerApi";

import { influencerSchema } from "../validations/influencerSchema";
import InfluencerDetails from "./InfluencerDetails";
import ImportInfluencersModal from "./ImportInfluencersModal";

export default function InfluencerList() {
    const navigate = useNavigate();

    const [influencers, setInfluencers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [search, setSearch] = useState("");
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [showImport, setShowImport] = useState(false);

    // SELECTED INFLUENCER DETAILS
    const [selectedInfluencer, setSelectedInfluencer] = useState(null);

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        contactNumber: "",
        status: "Active",
    });

    const [errors, setErrors] = useState({});

    useEffect(() => {
        fetchInfluencers();
    }, []);

    // ========================================
    // GET ALL INFLUENCERS
    // ========================================

    const fetchInfluencers = async () => {
        try {
            setLoading(true);

            const data = await fetchInfluencersApi();

            setInfluencers(data);
        } catch (error) {
            console.error("Fetch influencers error:", error);
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    // ========================================
    // HANDLE INPUT CHANGES
    // ========================================

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));

        setErrors((prev) => ({
            ...prev,
            [name]: "",
        }));
    };

    // ========================================
    // OPEN ADD MODAL
    // ========================================

    const handleAdd = () => {
        setEditingId(null);
        setErrors({});

        setFormData({
            name: "",
            email: "",
            contactNumber: "",
            status: "Active",
        });

        setShowModal(true);
    };

    // ========================================
    // OPEN EDIT MODAL
    // ========================================

    const handleEdit = (influencer) => {
        setEditingId(influencer._id);

        setFormData({
            name: influencer.name || "",
            email: influencer.email || "",
            contactNumber: influencer.contactNumber || "",
            status: influencer.status || "Active",
        });

        setErrors({});
        setShowModal(true);
    };

    // ========================================
    // CREATE / UPDATE INFLUENCER
    // ========================================

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (submitting) return;

        const result = influencerSchema.safeParse({
            ...formData,
            name: formData.name.trim(),
            email: formData.email.trim(),
            contactNumber: formData.contactNumber.trim(),
        });

        if (!result.success) {
            const fieldErrors = {};

            result.error.issues.forEach((issue) => {
                const field = issue.path[0];

                if (field && !fieldErrors[field]) {
                    fieldErrors[field] = issue.message;
                }
            });

            setErrors(fieldErrors);
            return;
        }

        try {
            setSubmitting(true);
            setErrors({});

            const payload = result.data;

            if (editingId) {
                await updateInfluencerApi(editingId, payload);
                alert("Influencer updated successfully");
            } else {
                await createInfluencerApi(payload);
                alert("Influencer created successfully");
            }

            setShowModal(false);
            setEditingId(null);

            await fetchInfluencers();
        } catch (error) {
            console.error("Save influencer error:", error);

            if (error.errors && typeof error.errors === "object") {
                setErrors(error.errors);
            } else {
                alert(error.message);
            }
        } finally {
            setSubmitting(false);
        }
    };

    // ========================================
    // ACTIVATE / DEACTIVATE INFLUENCER
    // ========================================

    const handleStatusChange = async (influencer) => {
        const newStatus =
            influencer.status === "Active" ? "Inactive" : "Active";

        try {
            await updateInfluencerStatusApi(
                influencer._id,
                newStatus
            );

            await fetchInfluencers();
        } catch (error) {
            console.error("Status update error:", error);
            alert(error.message);
        }
    };

    // ========================================
    // OPEN INFLUENCER COUPONS PAGE
    // ========================================

    const handleViewCoupons = (influencer) => {
        navigate(`/influencers/${influencer._id}/coupons`, {
            state: {
                influencer,
            },
        });
    };

    // ========================================
    // SEARCH INFLUENCERS
    // ========================================

    const filteredInfluencers = influencers.filter((influencer) => {
        const searchValue = search.toLowerCase().trim();

        return (
            influencer.name?.toLowerCase().includes(searchValue) ||
            influencer.email?.toLowerCase().includes(searchValue) ||
            influencer.contactNumber?.includes(searchValue) ||
            influencer.status?.toLowerCase().includes(searchValue)
        );
    });

    // ========================================
    // PAGINATION
    // ========================================

    const totalPages = Math.ceil(
        filteredInfluencers.length / itemsPerPage
    );

    const startIndex = (currentPage - 1) * itemsPerPage;

    const paginatedInfluencers = filteredInfluencers.slice(
        startIndex,
        startIndex + itemsPerPage
    );

    // RESET PAGE WHEN SEARCH CHANGES
    useEffect(() => {
        setCurrentPage(1);
    }, [search]);

    // KEEP CURRENT PAGE VALID
    useEffect(() => {
        if (totalPages > 0 && currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    // ========================================
    // INFLUENCER DETAILS VIEW
    // ========================================

    if (selectedInfluencer) {
        return (
            <InfluencerDetails
                influencer={selectedInfluencer}
                onBack={() => setSelectedInfluencer(null)}
            />
        );
    }

    return (
        <div className="influencer-page">

            {/* HEADER */}
            <div className="influencer-header">
                <div>
                    <h2>Influencer List</h2>
                </div>

                <div className="influencer-header-actions">

                    <button
                        type="button"
                        className="import-influencer-btn"
                        onClick={() => setShowImport(true)}
                    >
                        Import CSV / Excel
                    </button>

                    <button
                        type="button"
                        className="add-influencer-btn"
                        onClick={handleAdd}
                    >
                        + Add Influencer
                    </button>

                </div>
            </div>

            {/* INFLUENCER TABLE */}
            <div className="influencer-card">

                {/* SEARCH */}
                <div className="influencer-toolbar">

                    <input
                        type="text"
                        placeholder="Search by name, email or contact..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />

                </div>

                {/* TABLE */}
                <div className="influencer-table-wrapper">

                    <table className="influencer-table">

                        <thead>
                            <tr>
                                <th>Sr. No.</th>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Contact Number</th>
                                <th>Coupon No.</th>
                                <th>Status</th>
                                <th>Created Date</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>

                            {loading ? (
                                <tr>
                                    <td colSpan="8" className="table-message">
                                        Loading influencers...
                                    </td>
                                </tr>
                            ) : filteredInfluencers.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="table-message">
                                        No influencers found.
                                    </td>
                                </tr>
                            ) : (
                                paginatedInfluencers.map((influencer, index) => (
                                    <tr key={influencer._id}>

                                        {/* SERIAL NUMBER */}
                                        <td>
                                            {startIndex + index + 1}
                                        </td>

                                        {/* INFLUENCER NAME */}
                                        <td>
                                            <button
                                                type="button"
                                                className="influencer-name-link"
                                                onClick={() =>
                                                    setSelectedInfluencer(influencer)
                                                }
                                            >
                                                {influencer.name}
                                            </button>
                                        </td>

                                        {/* EMAIL */}
                                        <td>
                                            {influencer.email}
                                        </td>

                                        {/* CONTACT NUMBER */}
                                        <td>
                                            {influencer.contactNumber}
                                        </td>

                                        {/* COUPON COUNT */}
                                        <td>
                                            <button
                                                type="button"
                                                className="influencer-name-link"
                                                onClick={() =>
                                                    setSelectedInfluencer(influencer)
                                                }
                                                title={`View ${influencer.couponCount ?? 0} coupons`}
                                            >
                                                {influencer.couponCount ?? 0}
                                            </button>
                                        </td>

                                        {/* STATUS */}
                                        <td>
                                            <span
                                                className={`influencer-status ${
                                                    influencer.status === "Active"
                                                        ? "active"
                                                        : "inactive"
                                                }`}
                                            >
                                                {influencer.status}
                                            </span>
                                        </td>

                                        {/* CREATED DATE */}
                                        <td>
                                            {influencer.createdAt
                                                ? new Date(
                                                    influencer.createdAt
                                                ).toLocaleDateString()
                                                : "-"}
                                        </td>

                                        {/* ACTIONS */}
                                        <td>
                                            <div className="influencer-actions">

                                                <button
                                                    type="button"
                                                    className="edit-btn"
                                                    onClick={() =>
                                                        handleEdit(influencer)
                                                    }
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    type="button"
                                                    className="status-btn"
                                                    onClick={() =>
                                                        handleStatusChange(influencer)
                                                    }
                                                >
                                                    {influencer.status === "Active"
                                                        ? "Deactivate"
                                                        : "Activate"}
                                                </button>

                                            </div>
                                        </td>

                                    </tr>
                                ))
                            )}

                        </tbody>

                    </table>

                </div>

                {/* PAGINATION */}
                {!loading && filteredInfluencers.length > 0 && (
                    <div className="influencer-pagination">

                        <div className="pagination-info">
                            Showing {startIndex + 1} to{" "}
                            {Math.min(
                                startIndex + itemsPerPage,
                                filteredInfluencers.length
                            )}{" "}
                            of {filteredInfluencers.length} influencers
                        </div>

                        <div className="pagination-controls">

                            <select
                                value={itemsPerPage}
                                onChange={(e) => {
                                    setItemsPerPage(Number(e.target.value));
                                    setCurrentPage(1);
                                }}
                                className="pagination-limit"
                            >
                                <option value={10}>10</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                            </select>

                            <button
                                type="button"
                                className="pagination-btn"
                                onClick={() =>
                                    setCurrentPage((prev) => prev - 1)
                                }
                                disabled={currentPage === 1}
                            >
                                Previous
                            </button>

                            {Array.from(
                                { length: totalPages },
                                (_, index) => index + 1
                            ).map((page) => (
                                <button
                                    type="button"
                                    key={page}
                                    className={`pagination-btn ${
                                        currentPage === page ? "active" : ""
                                    }`}
                                    onClick={() => setCurrentPage(page)}
                                >
                                    {page}
                                </button>
                            ))}

                            <button
                                type="button"
                                className="pagination-btn"
                                onClick={() =>
                                    setCurrentPage((prev) => prev + 1)
                                }
                                disabled={
                                    currentPage === totalPages ||
                                    totalPages === 0
                                }
                            >
                                Next
                            </button>

                        </div>
                    </div>
                )}

            </div>

            {/* ADD / EDIT MODAL */}
            {showModal && (
                <div
                    className="influencer-modal-overlay"
                    onClick={() => !submitting && setShowModal(false)}
                >
                    <div
                        className="influencer-modal"
                        onClick={(e) => e.stopPropagation()}
                    >

                        <div className="influencer-modal-header">

                            <h3>
                                {editingId
                                    ? "Edit Influencer"
                                    : "Add Influencer"}
                            </h3>

                            <button
                                type="button"
                                className="modal-close-btn"
                                onClick={() => setShowModal(false)}
                                disabled={submitting}
                            >
                                ×
                            </button>

                        </div>

                        <form onSubmit={handleSubmit} noValidate>

                            {/* NAME */}
                            <div className="influencer-form-group">

                                <label>Influencer Name</label>

                                <input
                                    type="text"
                                    name="name"
                                    placeholder="Enter influencer name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    required
                                />

                                {errors.name && (
                                    <span className="field-error">
                                        {errors.name}
                                    </span>
                                )}

                            </div>

                            {/* EMAIL */}
                            <div className="influencer-form-group">

                                <label>Email Address</label>

                                <input
                                    type="email"
                                    name="email"
                                    placeholder="Enter email address"
                                    value={formData.email}
                                    onChange={handleChange}
                                    required
                                />

                                {errors.email && (
                                    <span className="field-error">
                                        {errors.email}
                                    </span>
                                )}

                            </div>

                            {/* CONTACT NUMBER */}
                            <div className="influencer-form-group">

                                <label>Contact Number</label>

                                <input
                                    type="tel"
                                    name="contactNumber"
                                    placeholder="Enter contact number"
                                    value={formData.contactNumber}
                                    onChange={handleChange}
                                    required
                                />

                                {errors.contactNumber && (
                                    <span className="field-error">
                                        {errors.contactNumber}
                                    </span>
                                )}

                            </div>

                            {/* STATUS */}
                            {editingId && (
                                <div className="influencer-form-group">

                                    <label>Status</label>

                                    <select
                                        name="status"
                                        value={formData.status}
                                        onChange={handleChange}
                                    >
                                        <option value="Active">Active</option>
                                        <option value="Inactive">Inactive</option>
                                    </select>

                                </div>
                            )}

                            {/* MODAL ACTIONS */}
                            <div className="influencer-modal-actions">

                                <button
                                    type="button"
                                    className="cancel-btn"
                                    onClick={() => setShowModal(false)}
                                    disabled={submitting}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="save-btn"
                                    disabled={submitting}
                                >
                                    {submitting
                                        ? "Saving..."
                                        : editingId
                                            ? "Update Influencer"
                                            : "Save Influencer"}
                                </button>

                            </div>

                        </form>

                    </div>
                </div>
            )}

            {/* IMPORT CSV / EXCEL MODAL */}
            {showImport && (
                <ImportInfluencersModal
                    existingInfluencers={influencers}
                    onClose={() => setShowImport(false)}
                    onImported={fetchInfluencers}
                />
            )}

        </div>
    );
}
