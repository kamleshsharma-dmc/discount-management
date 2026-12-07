
import { z } from "zod";

export const influencerSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Name must be at least 2 characters.")
        .max(50, "Name cannot exceed 50 characters.")
        .regex(
            /^[\p{L}\p{M} .'-]+$/u,
            "Name contains invalid characters."
        ),

    email: z
        .string()
        .trim()
        .email("Please enter a valid email address.")
        .max(254, "Email is too long.")
        .transform((value) => value.toLowerCase()),

    contactNumber: z
        .string()
        .trim()
        .regex(
            /^\+?[0-9\s().-]+$/,
            "Please enter a valid contact number."
        )
        .refine((value) => {
            const digits = value.replace(/\D/g, "");
            return digits.length >= 7 && digits.length <= 15;
        }, "Contact number must contain 7 to 15 digits."),

    status: z.enum(["Active", "Inactive"]).optional(),
});
