import React, { useState, useEffect } from 'react';

const AnimatedCounter = ({ value, duration = 600 }) => {
    const [count, setCount] = useState(0);

    useEffect(() => {
        const end = parseInt(value, 10) || 0;
        if (end <= 0) {
            setCount(0);
            return;
        }

        let current = 0;
        const stepTime = 25;
        const totalSteps = Math.max(1, Math.round(duration / stepTime));
        const increment = Math.max(1, Math.ceil(end / totalSteps));

        setCount(0);
        const timer = setInterval(() => {
            current += increment;
            if (current >= end) {
                setCount(end);
                clearInterval(timer);
            } else {
                setCount(current);
            }
        }, stepTime);

        return () => clearInterval(timer);
    }, [value, duration]);

    return <span className="tabular-nums">{count}</span>;
};

export default AnimatedCounter;
