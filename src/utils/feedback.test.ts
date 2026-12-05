import { describe, it, expect, vi, afterEach } from "vitest";
import { triggerHapticFeedback } from "./feedback";

// Each test swaps in its own fake `navigator` (via vi.stubGlobal) so the
// presence/behavior of `vibrate` is fully controlled, then restores the real
// one afterwards so nothing leaks into other tests.
const stubVibrate = (impl: (duration: number) => boolean) => {
    const vibrate = vi.fn(impl);
    vi.stubGlobal("navigator", { vibrate });
    return vibrate;
};

describe("triggerHapticFeedback", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("returns false when the Vibration API is not available", () => {
        vi.stubGlobal("navigator", {});
        expect(triggerHapticFeedback()).toBe(false);
    });

    it("returns true and vibrates for the default 40ms when the browser accepts", () => {
        const vibrate = stubVibrate(() => true);
        expect(triggerHapticFeedback()).toBe(true);
        expect(vibrate).toHaveBeenCalledTimes(1);
        expect(vibrate).toHaveBeenCalledWith(40);
    });

    it("passes a custom duration through to vibrate", () => {
        const vibrate = stubVibrate(() => true);
        triggerHapticFeedback(200);
        expect(vibrate).toHaveBeenCalledWith(200);
    });

    it("returns false when the browser rejects the request", () => {
        const vibrate = stubVibrate(() => false);
        expect(triggerHapticFeedback()).toBe(false);
        expect(vibrate).toHaveBeenCalledTimes(1);
    });

    it("returns false without throwing when vibrate throws", () => {
        stubVibrate(() => {
            throw new Error("vibrate blew up");
        });
        expect(() => triggerHapticFeedback()).not.toThrow();
        expect(triggerHapticFeedback()).toBe(false);
    });
});
