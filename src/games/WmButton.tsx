import { useState } from "react";

function WmButton({ id, x, y, size, disabled, hilite, onClick }: 
    { id?: string, x: number, y: number, size: number, disabled?: boolean, hilite?: boolean, onClick?: () => void }) {
    const [hover, setHover] = useState(false);
    const [downOn, setDownOn] = useState(false);

    if (disabled && hover) setHover(false);

    const handleHover = (inside: boolean) => {
        if (disabled) return;
        setHover(inside);
    }
    const handleDownOn = (down: boolean) => {
        if (disabled) return;
        setDownOn(down);
    }
    const resolveColor = () => {
        const getBaseColor = (hilite: boolean, hover: boolean) => hilite || downOn ? "#00ffff" : hover ? "#ff0000" : "#0000ff";
        return disabled ? `${getBaseColor(!!hilite, false)}55` : getBaseColor(hilite || downOn, hover);
    }

    return <circle cx={`${x}%`} cy={`${y}%`} r={`${size}%`}
                fill={resolveColor()} stroke="black" strokeWidth={"1"}
                onPointerEnter={() => handleHover(true)}
                onPointerLeave={() => handleHover(false)}
                onPointerDown={() => handleDownOn(true)}
                onPointerUp={() => handleDownOn(false)}
                onClick={onClick}
            ></circle>
}

export default WmButton;