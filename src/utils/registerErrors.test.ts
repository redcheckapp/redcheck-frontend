import { describe, it, expect } from "vitest";
import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { registerErrorKind, registerFieldErrors } from "./registerErrors";

const httpError = (status: number, data?: unknown): AxiosError => {
    const response = {
        status, data, statusText: "", headers: {}, config: { headers: new AxiosHeaders() },
    } as AxiosResponse;
    return new AxiosError("Request failed", "ERR_BAD_RESPONSE", undefined, undefined, response);
};

describe("registerErrorKind", () => {
    it("recognizes a taken email", () => {
        expect(registerErrorKind(httpError(409, { status: 409, detail: "Email already registered" })))
            .toBe("email-taken");
    });

    it("recognizes a taken username", () => {
        expect(registerErrorKind(httpError(409, { status: 409, detail: "Username already registered" })))
            .toBe("username-taken");
    });

    it("treats any other 409 as taken", () => {
        expect(registerErrorKind(httpError(409, { detail: "Something else" }))).toBe("taken");
        expect(registerErrorKind(httpError(409))).toBe("taken");
    });

    it("treats a server error as unavailable", () => {
        expect(registerErrorKind(httpError(500))).toBe("unavailable");
        expect(registerErrorKind(httpError(503, "<html>"))).toBe("unavailable");
    });

    it("treats a network error as unavailable", () => {
        expect(registerErrorKind(new AxiosError("Network Error", "ERR_NETWORK"))).toBe("unavailable");
    });

    it("leaves anything else as unknown", () => {
        expect(registerErrorKind(httpError(400, { detail: "Bad request" }))).toBe("unknown");
        expect(registerErrorKind(new Error("boom"))).toBe("unknown");
    });

    it("treats a 400 with fieldErrors as invalid", () => {
        expect(registerErrorKind(httpError(400, { fieldErrors: [{ field: "password", message: "x" }] })))
            .toBe("invalid");
    });
});

describe("registerFieldErrors", () => {
    it("lists every invalid field of a 400", () => {
        const error = httpError(400, {
            detail: "Request validation failed",
            fieldErrors: [
                { field: "username", message: "Username must be 3 to 30 characters long" },
                { field: "password", message: "Password must be 8 to 72 characters long" },
                { field: "username", message: "Username may only contain letters..." },
            ],
        });
        expect([...registerFieldErrors(error)].sort()).toEqual(["password", "username"]);
    });

    it("ignores unknown field names", () => {
        const error = httpError(400, { fieldErrors: [{ field: "nickname", message: "x" }, { field: "email" }] });
        expect([...registerFieldErrors(error)]).toEqual(["email"]);
    });

    it("is empty for a 400 without fieldErrors or another status", () => {
        expect(registerFieldErrors(httpError(400, { detail: "Bad request" })).size).toBe(0);
        expect(registerFieldErrors(httpError(409, { fieldErrors: [{ field: "email" }] })).size).toBe(0);
        expect(registerFieldErrors(new Error("boom")).size).toBe(0);
    });
});
