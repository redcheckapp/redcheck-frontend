// Turns true when the new interface is released (specs/notebook-base.md, part
// 3). Until then only admins can choose it, and everyone in a dev build.
export const NEW_UI_RELEASED = false;

export const canChooseUi = (isAdmin: boolean): boolean => NEW_UI_RELEASED || isAdmin || import.meta.env.DEV;
