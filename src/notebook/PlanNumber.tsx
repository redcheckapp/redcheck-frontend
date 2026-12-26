// Digits written with a pen, in a 20 by 28 box each.
const DIGITS = [
    "M10.5 3C5 3.5 3 9.5 3.4 15.5C3.8 21.5 6.5 25.5 10.5 25C15 24.4 17 18.5 16.4 12.5C15.9 7 14 3 9.6 3.4",
    "M5 8.5C8 7 10 5 11.6 2.8C11 10.5 10.8 18 11.2 25.4",
    "M4 8C5 4 9 2.4 12.4 3.6C16.4 5.2 15.8 10 12.6 14C9.8 17.6 6.4 21 3.6 24.6C8 23.8 12.6 24 17 24.8",
    "M4.4 5C8 2.4 14.6 2.8 14.4 7.4C14.2 11 10.6 12.8 7.8 13C12 12.8 16.4 15 15.8 19.6C15.2 24.6 8 26.4 3.8 22.8",
    "M12.6 3C9.6 8.4 6.2 13.4 3 17.6C7.6 17 12.4 17 17.2 17.4M12.8 11.4C12.4 16 12.2 20.6 12.6 25.4",
    "M15.6 3.6C12.4 3.4 9.4 3.4 6.2 3.8C5.6 6.8 5 9.6 4.6 12.4C9 10.2 15.8 11.4 15.6 17.6C15.4 24.4 8 26.4 3.6 22.6",
    "M13.6 3C8.4 6.4 4.2 12.4 4 18.2C3.8 23.4 8 26 11.8 24.6C16.2 23 17 17 13.4 14.8C10 12.8 5.6 14.8 4.4 18.6",
    "M3.8 4.2C8 3.6 12.2 3.4 16.4 3.4C12.6 10 9.4 17.4 7.8 25.4M6.4 14.2C9 13.8 11.6 13.6 14.4 13.8",
    "M14.8 5.4C12 2 6 2.8 5.8 7C5.6 11.6 15.6 13 15.6 19C15.6 25.6 4.6 26.4 4.4 19.8C4.2 14.4 14.4 12.4 14.8 5.4",
    "M15.4 8.4C14 3 7 1.8 5 6.8C3.4 11 7 14.8 11 13.4C14 12.4 15.4 10 15.6 7C15.8 13.4 14.4 20 11.4 25.4",
];

// Decoration; the list is an ol, which already counts for a screen reader.
export const PlanNumber = ({ value }: { value: number }) => {
    const digits = String(value).split("").map(Number);
    const width = digits.length * 17 + 3;
    return (
        <svg viewBox={`0 0 ${width} 28`} fill="none" aria-hidden="true" className="h-[1.35em] w-auto shrink-0">
            {digits.map((digit, i) => (
                <path
                    key={i}
                    d={DIGITS[digit]}
                    transform={`translate(${i * 17} 0)`}
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            ))}
        </svg>
    );
};
