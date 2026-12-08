import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ModalOverlay } from "./ModalOverlay";

const renderOverlay = (onClose: () => void, closeOnBackdropClick?: boolean) =>
    render(
        <ModalOverlay isOpen onClose={onClose} closeOnBackdropClick={closeOnBackdropClick}>
            {() => <div role="dialog">Dialog</div>}
        </ModalOverlay>
    );

const press = (down: Element, up: Element) => {
    fireEvent.mouseDown(down);
    // A click lands on the common ancestor of where the press started and ended.
    fireEvent.click(up);
};

describe("ModalOverlay backdrop click", () => {
    it("does nothing without closeOnBackdropClick", () => {
        const onClose = vi.fn();
        renderOverlay(onClose);
        const backdrop = screen.getByTestId("modal-backdrop");
        press(backdrop, backdrop);
        expect(onClose).not.toHaveBeenCalled();
    });

    it("closes on a press on the backdrop with closeOnBackdropClick", () => {
        const onClose = vi.fn();
        renderOverlay(onClose, true);
        const backdrop = screen.getByTestId("modal-backdrop");
        press(backdrop, backdrop);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("doesn't close when the press starts inside the dialog and ends outside", () => {
        const onClose = vi.fn();
        renderOverlay(onClose, true);
        press(screen.getByRole("dialog"), screen.getByTestId("modal-backdrop"));
        expect(onClose).not.toHaveBeenCalled();
    });
});
