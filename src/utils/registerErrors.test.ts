import { describe, it, expect } from "vitest";
import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { registerErrorKind } from "./registerErrors";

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
});
