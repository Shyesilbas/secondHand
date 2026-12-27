package com.serhat.secondhand.admin.exception;

import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.core.exception.BusinessException;

/** A rejected admin refresh. Its own type so the token status written before it is thrown can commit. */
public class AdminRefreshTokenException extends BusinessException {

    public AdminRefreshTokenException(AdminErrorCodes errorCode) {
        super(errorCode);
    }
}
