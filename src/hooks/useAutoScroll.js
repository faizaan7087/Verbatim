import { useState, useRef, useEffect } from 'react';

export const useAutoScroll = (speed) => {
    const [isPlaying, setIsPlaying] = useState(false);
    const scrollRef = useRef(null);
    const scrollY = useRef(0);
    const animationRef = useRef(null);
    const isAutoScrolling = useRef(false);

    const autoScroll = () => {
        if (scrollRef.current && isPlaying) {
            isAutoScrolling.current = true;
            scrollY.current += speed;
            scrollRef.current.scrollTo({ y: scrollY.current, animated: false });
            
            // Clear the flag after a short delay to allow onScroll to be ignored
            setTimeout(() => {
                isAutoScrolling.current = false;
            }, 20);

            animationRef.current = requestAnimationFrame(autoScroll);
        }
    };

    useEffect(() => {
        if (isPlaying) {
            animationRef.current = requestAnimationFrame(autoScroll);
        } else {
            if (animationRef.current) cancelAnimationFrame(animationRef.current);
        }
        return () => {
            if (animationRef.current) cancelAnimationFrame(animationRef.current);
        };
    }, [isPlaying, speed]);

    const togglePlay = () => setIsPlaying(prev => !prev);
    const stopPlay = () => setIsPlaying(false);
    const startPlay = () => setIsPlaying(true);

    const handleScroll = (event) => {
        // Only update scrollY if the user is scrolling manually
        if (!isAutoScrolling.current) {
            scrollY.current = event.nativeEvent.contentOffset.y;
        }
    };

    const scrollToPosition = (y, animated = true) => {
        if (scrollRef.current) {
            isAutoScrolling.current = true;
            scrollY.current = y;
            scrollRef.current.scrollTo({ y, animated });
            
            setTimeout(() => {
                isAutoScrolling.current = false;
            }, 100);
        }
    };

    return {
        scrollRef,
        isPlaying,
        togglePlay,
        stopPlay,
        startPlay,
        handleScroll,
        scrollToPosition,
    };
};
