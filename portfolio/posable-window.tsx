import { useEffect, useRef } from "react";
import { mount } from "./posable-dance";

export default function PosableWindow() {
    const stage = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (stage.current) return mount(stage.current);
    }, []);
    return <div ref={stage} />;
}
