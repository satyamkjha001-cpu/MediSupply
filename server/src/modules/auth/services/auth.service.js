import dbPool from '../../../config/database.js'
import AppError from '../../../utils/app-error.js'
import { HTTP_STATUS } from '../../../utils/constants.js';
import {
    hashPassword,
    verifyPassword,
    verifyPasswordForUnknownAccount
} from '../../../utils/password.js';


import { signAccessToken } from '../../../utils/jwt.js';
import { requireMailer } from '../../../utils/mailer.js';
import { issueUserToken, sendTokenEmail } from './account-token.service.js';

import { insertUserQuery  , 
         findUserByEmailQuery ,
         updateLastLoginQuery,
         findUserByIdQuery
         } from '../queries/auth.queries.js';

// Registers a user and emails a verification link. The account and its link are
// saved together; the email goes out only after that has succeeded.

export const registerUserService  = async(userData) =>{

    const { first_name , last_name , email , password , phone  } = userData

    // Without email the new account could never be verified, so stop here.
    requireMailer();

    // Hash Password before database integration

    const passwordHash = await hashPassword(password);

    const client = await dbPool.connect();

    try{

        await client.query('BEGIN');

        const result  = await client.query(
            insertUserQuery , [ first_name , last_name , email , passwordHash , phone ?? null ]
        );

        const user = result.rows[0];
        const token = await issueUserToken(client, user.id, 'email_verification');

        await client.query('COMMIT');
        await sendTokenEmail(user.email, 'email_verification', token);

        return {
            id: user.id,
            first_name: user.first_name,
            last_name: user.last_name,
            email: user.email,
            platform_role: user.platform_role,
            is_active: user.is_active,
            email_verified_at: user.email_verified_at
        };

    }
    catch(error){

        await client.query('ROLLBACK');

        if (
            error.code === '23505' &&
            error.constraint === 'users_phone_key'
        ) {
            throw new AppError(
                'This phone number is already registered.',
                HTTP_STATUS.CONFLICT,
                'PHONE_ALREADY_EXISTS'
            );
        }

        if (
            error.code === '23505' &&
            (
                error.constraint?.toLowerCase().includes('email') ||
                error.detail?.toLowerCase().includes('email')
            )
        ) {
            throw new AppError(
                'An account with this email already exists.',
                HTTP_STATUS.CONFLICT,
                'EMAIL_ALREADY_EXISTS'
            );
        }

        throw error;
    }
    finally{
        client.release();
    }

}


// Login an existing user 

export const loginUserService = async ( userData )=>{

    const { email , password } = userData 

    // Find user by email
    
    const result = await dbPool.query( findUserByEmailQuery , [email]);

    const user = result.rows[0];

    // Verify the password

    const isPasswordValid = user
              ? await verifyPassword(password, user.password_hash)
              : await verifyPasswordForUnknownAccount(password).then(() => false);

    // 3. Generic authentication failure

    if(  !user || !isPasswordValid || !user.is_active ){

        throw new AppError( 
            'Invalid email or password',
            HTTP_STATUS.UNAUTHORIZED,
            'INVALID_CREDENTIALS'
        );
    }

    // Only someone who knows the password can learn that the email is unverified.
    if( !user.email_verified_at ){

        throw new AppError(
            'Verify your email address before signing in.',
            HTTP_STATUS.FORBIDDEN,
            'EMAIL_NOT_VERIFIED'
        );
    }

    // Update last login time stamp 

    await dbPool.query( updateLastLoginQuery , [user.id] )

    // Generate access token
    const accessToken = await signAccessToken(user.id);


    // Return public user information

    return {
        accessToken,
        user: {
            id: user.id,
            first_name: user.first_name,
            last_name: user.last_name,
            email: user.email,
            platform_role: user.platform_role,
            is_active: user.is_active,
            email_verified_at: user.email_verified_at
        }
     }
};


// Runs on every signed-in request, so a disabled account, a role change or a
// password reset takes effect at once instead of when the token expires.
export const getAuthenticatedUserService = async (userId, tokenIssuedAt) => {

    const result = await dbPool.query(findUserByIdQuery , [userId]);

    const user = result.rows[0];

    // JWT issue times are whole seconds, so compare whole seconds.
    const isSessionStale = Boolean(user?.password_changed_at) &&
        tokenIssuedAt < Math.floor(user.password_changed_at.getTime() / 1000);

    if (!user || !user.is_active || !user.email_verified_at || isSessionStale) {
        throw new AppError(
            'Authentication required.',
            HTTP_STATUS.UNAUTHORIZED,
            'INVALID_AUTHENTICATION'
        );
    }

    return {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        platform_role: user.platform_role,
        is_active: user.is_active,
        email_verified_at: user.email_verified_at
    };

}