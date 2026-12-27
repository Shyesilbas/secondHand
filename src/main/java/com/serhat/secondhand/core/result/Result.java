package com.serhat.secondhand.core.result;

import com.serhat.secondhand.core.exception.ErrorCode;
import lombok.Getter;

import java.util.function.Function;
import java.util.function.Supplier;

@Getter
public class Result<T> {
    private final boolean success;
    private final String message;
    private final T data;
    private final String errorCode;
    /** Read by {@link ResultRollbackAspect} only; see {@link #errorKeepingChanges(ErrorCode)}. */
    private final boolean keepChanges;

    private Result(boolean success, String message, T data, String errorCode) {
        this(success, message, data, errorCode, false);
    }

    private Result(boolean success, String message, T data, String errorCode, boolean keepChanges) {
        this.success = success;
        this.message = message;
        this.data = data;
        this.errorCode = errorCode;
        this.keepChanges = keepChanges;
    }


    public static <T> Result<T> success() {
        return new Result<>(true, null, null, null);
    }

    public static <T> Result<T> success(T data) {
        return new Result<>(true, null, data, null);
    }

    public static <T> Result<T> success(T data, String message) {
        return new Result<>(true, message, data, null);
    }

    public static <T> Result<T> error(String message) {
        return new Result<>(false, message, null, null);
    }

    public static <T> Result<T> error(String message, String errorCode) {
        return new Result<>(false, message, null, errorCode);
    }

    public static <T> Result<T> error(ErrorCode errorCode) {
        return new Result<>(false, errorCode.getMessage(), null, errorCode.getCode());
    }

    /**
     * An error whose transaction still commits, for writes that record the failure itself (a counted wrong
     * code, an offer found expired). Every other error rolls back, see {@link ResultRollbackAspect}.
     * {@link #propagateError()}, {@link #map} and {@link #flatMap} return a plain error: an outer
     * transaction has to decide for itself.
     */
    public static <T> Result<T> errorKeepingChanges(ErrorCode errorCode) {
        return errorKeepingChanges(errorCode.getMessage(), errorCode.getCode());
    }

    /** @see #errorKeepingChanges(ErrorCode) */
    public static <T> Result<T> errorKeepingChanges(String message, String errorCode) {
        return new Result<>(false, message, null, errorCode, true);
    }


    public boolean isError() {
        return !success;
    }


    public <R> Result<R> map(Function<? super T, ? extends R> mapper) {
        if (isError()) {
            return Result.error(this.message, this.errorCode);
        }
        return Result.success(mapper.apply(this.data));
    }

    public <R> Result<R> flatMap(Function<? super T, Result<R>> mapper) {
        if (isError()) {
            return Result.error(this.message, this.errorCode);
        }
        return mapper.apply(this.data);
    }

    public <R> Result<R> propagateError() {
        return Result.error(this.message, this.errorCode);
    }

    public T orElse(T other) {
        return isError() ? other : data;
    }

    public <X extends Throwable> T orElseThrow(Supplier<? extends X> exceptionSupplier) throws X {
        if (isError()) {
            throw exceptionSupplier.get();
        }
        return data;
    }

}