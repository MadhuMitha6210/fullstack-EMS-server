
import { Router } from "express";
import { protect } from "../Middleware/auth.js";

const profileRouter = Router();

// Get employee profile
profileRouter.get("/", protect, async (req, res) => {
    try {
        const Employee = (await import("../models/Employee.js")).default;

        const employee = await Employee.findOne({
            userId: req.session.userId
        }).populate("userId");

        if (!employee) {
            return res.status(404).json({
                error: "Employee not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: employee
        });

    } catch (error) {
        console.error("Get Profile Error:", error);

        return res.status(500).json({
            error: "Failed to fetch profile"
        });
    }
});

export default profileRouter;
