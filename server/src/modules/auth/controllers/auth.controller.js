import { HTTP_STATUS } from "../../../utils/constants.js";    
import { 
         registerUserService,
         loginUserService ,

         } from "../services/auth.service.js";
import {
    requestEmailVerificationService,
    requestPasswordResetService,
    resetPasswordService,
    verifyEmailService
} from "../services/account-token.service.js";
import { clearLoginLimits } from "../middleware/auth-rate-limit.middleware.js";
import { randomBytes } from "node:crypto";


import {
    ACCESS_COOKIE_NAME,
    accessCookieOptions,
    CSRF_COOKIE_NAME,
    csrfCookieOptions,
    clearAccessCookieOptions,
    clearCsrfCookieOptions,
} from "../../../config/cookies.js"


// POST /api/auth/register

export const registerUser = async ( req , res ) =>{

    const user = await registerUserService(req.validatedBody)

    return res.status( HTTP_STATUS.CREATED ).json(
        {
            
            success : true ,
            message: 'Account created. Check your email to verify your address.',
            data: user
        }
    )
};


// POST /api/auth/login

export const loginUser = async (req, res) => {

    let result;

    try {
        result = await loginUserService(req.validatedBody);
    } catch (error) {
        if (error.errorCode !== 'INVALID_CREDENTIALS') {
            await res.locals.settleLoginAttempt();
        }
        throw error;
    }

    await res.locals.settleLoginAttempt();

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

// POST /api/auth/verification-email
export const requestEmailVerification = async (req, res) => {
    await requestEmailVerificationService(req.validatedBody.email);

    // The same answer for every address, so accounts cannot be discovered here.
    return res.status(HTTP_STATUS.OK).json({
        success: true,
        message: 'If this address has an unverified account, a new link is on its way.'
    });
};

// POST /api/auth/verify-email
export const verifyEmail = async (req, res) => {
    await verifyEmailService(req.validatedBody.token);

    return res.status(HTTP_STATUS.OK).json({
        success: true,
        message: 'Email address verified. You can now sign in.'
    });
};

// POST /api/auth/forgot-password
export const requestPasswordReset = async (req, res) => {
    await requestPasswordResetService(req.validatedBody.email);

    return res.status(HTTP_STATUS.OK).json({
        success: true,
        message: 'If this address has an account, a password reset link is on its way.'
    });
};

// POST /api/auth/reset-password
export const resetPassword = async (req, res) => {
    const email = await resetPasswordService(req.validatedBody);
    await clearLoginLimits(req, email);

    res.clearCookie(ACCESS_COOKIE_NAME, clearAccessCookieOptions);
    res.clearCookie(CSRF_COOKIE_NAME, clearCsrfCookieOptions);

    return res.status(HTTP_STATUS.OK).json({
        success: true,
        message: 'Password changed. Sign in with your new password.'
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

