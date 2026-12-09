import dbPool from '../../config/database.js'
import AppError from '../../utils/app-error.js'
import { HTTP_STATUS } from '../../utils/constants.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';


import { signAccessToken } from '../../utils/jwt.js';

import { insertUserQuery  , 
         findUserByEmailQuery ,
         updateLastLoginQuery,
         findUserByIdQuery
         } from './queries/auth.queries.js';

// Register a new User

export const registerUserService  = async(userData) =>{

    const { first_name , last_name , email , password , phone  } = userData

    // Hash Password before database integration

    const passwordHash = await hashPassword(password);

    try{

        const result  = await dbPool.query(
            insertUserQuery , [ first_name , last_name , email , passwordHash , phone ?? null ]
        );

        const user = result.rows[0];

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

        if( 
             error.code === '23505' &&
            error.constraint?.toLowerCase().includes('email')
         ) {
            throw new AppError(
                'An account with this email already exists.',
                HTTP_STATUS.CONFLICT,
                'EMAIL_ALREADY_EXISTS'
            );
        }

        throw error;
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
              ? await verifyPassword( password , user.password_hash )
              : false ;

    // 3. Generic authentication failure

    if(  !user || !isPasswordValid || !user.is_active ||  !user.email_verified_at ){

        throw new AppError( 
            'Invalid email or password',
            HTTP_STATUS.UNAUTHORIZED,
            'INVALID_CREDENTIALS'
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


export const getAuthenticatedUserService = async (userId) => {

    const result = await dbPool.query(findUserByIdQuery , [userId]);

    const user = result.rows[0];

    if (!user || !user.is_active || !user.email_verified_at) {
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