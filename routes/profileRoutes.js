import { Router } from "express";
import { protect } from "../Middleware/auth.js";

const profileRouter = Router();

// Get employee profile
profileRouter.get("/", protect, async (req, res) => {
    try {
        const Employee = (await import("../models/Employee.js")).default;
        const User = (await import("../models/User.js")).default;

        const employee = await Employee.findOne({
            userId: req.session.userId
        }).populate("userId");

        if (!employee) {
            const user = await User.findById(req.session.userId).select("-password");
            if (!user) {
                return res.status(404).json({
                    error: "Profile not found"
                });
            }
            return res.status(200).json(user);
        }

        return res.status(200).json(employee);

    } catch (error) {
        console.error("Get Profile Error:", error);

        return res.status(500).json({
            error: "Failed to fetch profile"
        });
    }
});

export default profileRouter;