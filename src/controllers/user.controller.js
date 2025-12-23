import { User } from '../models/user.model.js'
import { Doctor } from '../models/doctor.model.js'
import { Patient } from '../models/patient.model.js'
import { Staff } from '../models/staff.model.js'
import { ApiResponse } from '../utils/ApiResponse.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { uploadOnCloudinary } from '../utils/cloudinary.js'
import { log } from 'console'
// import { Admin } from 'mongodb'

const generateAccessAndRefreshToken = async (userId) => {
    try {
        const user = await User.findOne(userId)
        const accessToken = user.generateAccessToken()
        const refreshToken = user.generateRefreshToken()

        user.refreshToken = refreshToken;
        user.save({ validateBeforeSave: false });

        return { accessToken, refreshToken }
    } catch (error) {
        throw new ApiError(500, 'Something went wrong while generating access and refresh token')
    }
}

const registerUser = asyncHandler(async (req, res) => {
    console.log(req.body);

    const { fullName, profession, email, password, gender,
        age, city, specialization, hospital,
        work, dateOfJoining } = req.body;

    if ([fullName, profession, email, password].some(field => !field || field.trim() === '')) {
        throw new ApiError(400, 'All required fields must be provided');
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
        throw new ApiError(400, 'User already exists');
    }

    const modelMap = {
        Doctor,
        Patient,
        Staff,
        // Admin
    };

    const professionData = {
        Doctor: { fullName, age, city, specialization, hospital },
        Patient: { fullName, age, gender },
        Staff: { fullName, work, dateOfJoining }
    };

    const ProfileModel = modelMap[profession];
    if (!ProfileModel) {
        throw new ApiError(400, 'Invalid profession type');
    }

    const avatarLocalPath = req.file?.path;

    // const coverImageLocalPath = req.files?.coverImage[0]?.path;

    if (!avatarLocalPath) {
        throw new ApiError(400, 'Avatar is required')
    }

    let avatar = await uploadOnCloudinary(avatarLocalPath)

    let avatarUrl = avatar?.url

    if (!avatarUrl) {
        throw new ApiError(401, "Avatar is not provided");
    }

    const user = await User.create({
        fullName,
        profession,
        email,
        password,
        avatar: avatarUrl
    })

    const profile = await ProfileModel.create({ userId: user._id, ...professionData[profession] });

    return res.status(201).json({
        name: user.fullName,
        email: user.email,
        profession: user.profession,
        avatar: avatarUrl
    })
});

const registerAdmin = asyncHandler(async (req, res) => {
    console.log(req.body);

    const { fullName, profession, email, password } = req.body;

    if ([fullName, profession, email, password].some(field => !field || field.trim() === '')) {
        throw new ApiError(400, 'All required fields must be provided');
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
        throw new ApiError(400, 'User already exists');
    }

    // console.log(profession);

    const user = await User.create({
        fullName,
        profession,
        email,
        password,
    })

    return res.status(201).json({
        name: user.fullName,
        email: user.email,
        profession: user.profession,
    })
});

const login = asyncHandler(async (req, res) => {
    console.log("🚀 Login route hit");

    const { email, password } = req.body;
    console.log("Email:", email);
    console.log("Password:", password);

    const user = await User.findOne({ email })

    if (!user) throw new Error("User not found");

    const isValid = await user.passwordCheck(password);
    if (!isValid) throw new Error("Invalid password");

    const { accessToken, refreshToken } = await generateAccessAndRefreshToken(user._id);

    // user.refreshToken = refreshToken;
    // req.user=user
    await user.save({ validateBeforeSave: false });

    res
        .status(200)
        .cookie("accessToken", accessToken, {
            httpOnly: true,
            secure: false,
            sameSite: "strict"
        })
        .cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: false,
            sameSite: "strict"
        })
        .json(user);
});

// const login = asyncHandler(async (req, res) => {
//     try {
//         console.log("🚀 Login route hit");
//         res.json({ message: "Test successful" });
//     } catch (error) {
//         console.error("❌ Error:", error);
//         res.status(500).json({ error: error.message });
//     }
// });

const updateUser = asyncHandler(async (req, res) => {
    const userId = req.user._id
    const { fullName, email, profileData, byDoctor, medicine } = req.body

    const modelMap = {
        Doctor,
        Patient,
        Staff
    };

    const user = await User.findById(userId)
    if (!user) throw new ApiError(404, "User not found");
    if (fullName) user.fullName = fullName;
    if (email) user.email = email;

    const Model = modelMap[user.profession];
    if (Model && user.profile && profileData) {
        await Model.findByIdAndUpdate(
            user.profile,
            profileData,
            {
                new: true,
                runValidators: true
            })
    }

    await user.save();

    return res
        .status(200)
        .json(new ApiResponse(201, null, 'User updated successfully'))
})

const logOut = asyncHandler(async (req, res) => {
    await User.findByIdAndUpdate(req.user._id,
        {
            $unset: {
                refreshToken: 1
            }
        },
        {
            new: true
        }
    )

    const options = {
        httpOnly: true,
        // secure: true
    }

    return res
        .status(200)
        .clearCookie("accessToken", options)
        .clearCookie("refreshToken", options)
        .json(
            new ApiResponse(
                200,
                {},
                "User logged out successfully"
            )
        )
})

const getUserDetails = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id);

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    res.status(200).json(new ApiResponse(200, user));
});

const getUserList = asyncHandler(async (req, res) => {
    const user = await User.find();

    if (user.length === 0) {
        throw new ApiError(404, "No users found");
    }

    res.status(200).json(new ApiResponse(200, user, 'User Lists is returned'));
});

const getAllDoctors = asyncHandler(async (req, res) => {
    const doctors = await Doctor.find();

    if (doctors.length === 0) {
        throw new ApiError(404, "No doctors found.");
    }

    return res
        .status(200)
        .json(new ApiResponse(200, doctors, "Doctors successfully listed."));
});

export { registerUser, registerAdmin, login, logOut, updateUser, getUserDetails, getUserList, getAllDoctors };
