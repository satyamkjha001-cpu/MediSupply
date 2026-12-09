import { HTTP_STATUS } from "../../utils/constants.js";    
import { 
         registerUserService,
         loginUserService ,

         } from "./auth.service.js";
import { randomBytes } from "node:crypto";


import {
    ACCESS_COOKIE_NAME,
    accessCookieOptions,
    CSRF_COOKIE_NAME,
    csrfCookieOptions,
    clearAccessCookieOptions,
    clearCsrfCookieOptions,
} from "../../config/cookies.js"


// POST /api/auth/register

export const registerUser = async ( req , res ) =>{

    const user = await registerUserService(req.validatedBody)

    return res.status( HTTP_STATUS.CREATED ).json(
        {
            
            success : true ,
            message: 'User registered successfully.',
            data: user
        }
    )
};


// POST /api/auth/login

export const loginUser = async (req, res) => {

    const result = await loginUserService(req.validatedBody);

    const { accessToken, user } = result;

    res.cookie(
            ACCESS_COOKIE_NAME,
            accessToken,
            accessCookieOptions
        );

    // The readable CSRF cookie participates in double-submit validation.
    // JavaScript must send its value back as X-CSRF-Token; neither cookie
    // nor token may ever be used as a substitute for JWT verification.
    res.cookie(
        CSRF_COOKIE_NAME,
        randomBytes(32).toString('base64url'),
        csrfCookieOptions
    );

    return res.status(HTTP_STATUS.OK).json({
        success: true,
        message: 'Login successful.',
        data: {
            user
        }
    });
}

// POST /api/auth/logout
export const logoutUser = (req, res) => {
    // Match the original cookie name and security attributes so the browser
    // removes the session cookie; this does not revoke an already copied JWT.
    res.clearCookie(ACCESS_COOKIE_NAME, clearAccessCookieOptions);
    res.clearCookie(CSRF_COOKIE_NAME, clearCsrfCookieOptions);

    return res.status(HTTP_STATUS.OK).json({
        success: true,
        message: 'Logout successful.'
    });
};

// GET /api/auth/me
export const getCurrentUser = async (req, res) => {
    return res.status(HTTP_STATUS.OK).json({
        success: true,
        message: 'Authenticated user retrieved successfully.',
        data: req.user
    });
};

