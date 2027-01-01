
import Employee from "../models/Employee.js";
import bcrypt from "bcrypt";
import User from "../models/User.js";

// Get employees
// GET /api/employees
export const getEmployee = async (req, res) => {
    try {
        const { department } = req.query;

        const where = {
            isDeleted: false
        };

        if (department) {
            where.department = department;
        }

        const employees = await Employee.find(where)
            .sort({ createdAt: -1 })
            .populate("userId", "email role")
            .lean();

        const result = employees.map((emp) => ({
            ...emp,
            id: emp._id.toString(),
            user: emp.userId
                ? {
                    email: emp.userId.email,
                    role: emp.userId.role
                }
                : null
        }));

        return res.json(result);

    } catch (error) {
        console.error("Get employees error:", error);

        return res.status(500).json({
            error: "Failed to fetch employees"
        });
    }
};

// Create employee
// POST /api/employees
export const createEmployee = async (req, res) => {
    let createdUser = null;

    try {
        // Check whether request body exists
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({
                success: false,
                error: "Request body is missing or invalid"
            });
        }

        const {
            firstName,
            lastName,
            email,
            phone,
            position,
            department,
            basicSalary,
            allowances,
            deductions,
            joinDate,
            password,
            role,
            bio
        } = req.body;

        // Validate required fields
        if (
            !firstName?.trim() ||
            !lastName?.trim() ||
            !email?.trim() ||
            !phone?.trim() ||
            !position?.trim() ||
            !password ||
            !joinDate
        ) {
            return res.status(400).json({
                success: false,
                error: "Please provide all required fields"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Check whether email already exists
        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(400).json({
                success: false,
                error: "Email already exists"
            });
        }

        // Hash password
        const hashed = await bcrypt.hash(password, 10);

        // Create user
        const user = await User.create({
            email: normalizedEmail,
            password: hashed,
            role: role || "EMPLOYEE"
        });

        createdUser = user;

        // Create employee
        const employee = await Employee.create({
            userId: user._id,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: normalizedEmail,
            phone,
            position,
            department: department || undefined,
            basicSalary: Number(basicSalary) || 0,
            allowances: Number(allowances) || 0,
            deductions: Number(deductions) || 0,
            joinDate: new Date(joinDate),
            employmentStatus: "ACTIVE",
            bio: bio || ""
        });

        return res.status(201).json({
            success: true,
            employee
        });

    } catch (error) {
        // Roll back user if employee creation fails
        if (createdUser) {
            try {
                await User.findByIdAndDelete(createdUser._id);
            } catch (rollbackError) {
                console.error("User rollback error:", rollbackError);
            }
        }

        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                error: "Email already exists"
            });
        }

        console.error("Create employee error:", error);

        return res.status(500).json({
            success: false,
            error: "Failed to create employee"
        });
    }
};

// Update employee
// PUT /api/employees/:id
export const updateEmployee = async (req, res) => {
    try {
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({
                error: "Request body is missing or invalid"
            });
        }

        const { id } = req.params;

        const {
            firstName,
            lastName,
            email,
            phone,
            position,
            department,
            basicSalary,
            allowances,
            deductions,
            password,
            role,
            bio,
            employmentStatus,
            joinDate
        } = req.body;

        const employee = await Employee.findOne({
            _id: id,
            isDeleted: false
        });

        if (!employee) {
            return res.status(404).json({
                error: "Employee not found"
            });
        }

        // Check whether another user already uses this email
        const normalizedEmail = email?.trim().toLowerCase();

        if (normalizedEmail) {
            const existingUser = await User.findOne({
                email: normalizedEmail,
                _id: { $ne: employee.userId }
            });

            if (existingUser) {
                return res.status(400).json({
                    error: "Email already exists"
                });
            }
        }

        // Update employee details
        const employeeUpdate = {};

        if (firstName !== undefined) employeeUpdate.firstName = firstName;
        if (lastName !== undefined) employeeUpdate.lastName = lastName;
        if (phone !== undefined) employeeUpdate.phone = phone;
        if (position !== undefined) employeeUpdate.position = position;
        if (department !== undefined) {
            employeeUpdate.department = department || undefined;
        }
        if (basicSalary !== undefined) {
            employeeUpdate.basicSalary = Number(basicSalary) || 0;
        }
        if (allowances !== undefined) {
            employeeUpdate.allowances = Number(allowances) || 0;
        }
        if (deductions !== undefined) {
            employeeUpdate.deductions = Number(deductions) || 0;
        }
        if (bio !== undefined) employeeUpdate.bio = bio;
        if (employmentStatus !== undefined) {
            employeeUpdate.employmentStatus = employmentStatus;
        }
        if (joinDate) {
            employeeUpdate.joinDate = new Date(joinDate);
        }
        if (normalizedEmail) {
            employeeUpdate.email = normalizedEmail;
        }

        await Employee.findByIdAndUpdate(
            id,
            { $set: employeeUpdate },
            { runValidators: true }
        );

        // Update user record
        const userUpdate = {};

        if (normalizedEmail) {
            userUpdate.email = normalizedEmail;
        }

        if (role) {
            userUpdate.role = role;
        }

        if (password?.trim()) {
            userUpdate.password = await bcrypt.hash(password, 10);
        }

        if (Object.keys(userUpdate).length > 0) {
            await User.findByIdAndUpdate(
                employee.userId,
                { $set: userUpdate },
                { runValidators: true }
            );
        }

        return res.json({
            success: true,
            message: "Employee updated successfully"
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({
                error: "Email already exists"
            });
        }

        console.error("Update employee error:", error);

        return res.status(500).json({
            error: "Failed to update employee"
        });
    }
};

// Delete employee
// DELETE /api/employees/:id
export const deleteEmployee = async (req, res) => {
    try {
        const { id } = req.params;

        const employee = await Employee.findOne({
            _id: id,
            isDeleted: false
        });

        if (!employee) {
            return res.status(404).json({
                error: "Employee not found"
            });
        }

        employee.isDeleted = true;
        employee.employmentStatus = "INACTIVE";

        await employee.save();

        return res.json({
            success: true,
            message: "Employee deleted successfully"
        });

    } catch (error) {
        console.error("Delete employee error:", error);

        return res.status(500).json({
            error: "Failed to delete employee"
        });
    }
};
