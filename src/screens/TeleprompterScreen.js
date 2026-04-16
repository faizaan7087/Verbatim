import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Animated } from 'react-native';
import { CameraView } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Colors } from '../constants/Colors';
import { useScripts } from '../context/ScriptContext';

// Hooks
import { useAutoScroll } from '../hooks/useAutoScroll';
import { useCameraRecording } from '../hooks/useCameraRecording';
import { useTeleprompterLayout } from '../hooks/useTeleprompterLayout';

// Components
import TeleprompterHeader from '../components/TeleprompterHeader';
import TeleprompterControls from '../components/TeleprompterControls';
import TeleprompterOverlay from '../components/TeleprompterOverlay';
import CountdownOverlay from '../components/CountdownOverlay';

// --- Safe Native Module Loading ---
let ExpoSpeechRecognitionModule = null;
let useSpeechRecognitionEvent = null;

try {
    // Using require instead of import to prevent top-level crashes in Expo Go
    const SpeechLib = require('expo-speech-recognition');
    ExpoSpeechRecognitionModule = SpeechLib.ExpoSpeechRecognitionModule;
    useSpeechRecognitionEvent = SpeechLib.useSpeechRecognitionEvent;
} catch (e) {
    console.log("Speech recognition native module not found. This is normal in Expo Go.");
}

/**
 * A separate component to handle Speech hooks safely.
 */
const SpeechRecognitionHandler = ({
    active,
    scriptWords,
    onStatusUpdate,
    onListeningChange,
    onWordMatch
}) => {
    const currentWordIndex = useRef(0);
    const activeRef = useRef(active);
    const scriptWordsRef = useRef(scriptWords);
    const onStatusUpdateRef = useRef(onStatusUpdate);
    const onWordMatchRef = useRef(onWordMatch);
    
    // Use a ref to track what we've already matched to avoid duplicate processing
    const lastMatchedTranscriptWordIndex = useRef(-1);

    // Sync refs with props to avoid stale closures in event listeners
    useEffect(() => {
        activeRef.current = active;
        if (active) {
            currentWordIndex.current = 0;
            lastMatchedTranscriptWordIndex.current = -1;
        }
    }, [active]);

    useEffect(() => {
        scriptWordsRef.current = scriptWords;
    }, [scriptWords]);

    useEffect(() => {
        onStatusUpdateRef.current = onStatusUpdate;
    }, [onStatusUpdate]);

    useEffect(() => {
        onWordMatchRef.current = onWordMatch;
    }, [onWordMatch]);

    // Only call the hook if it actually exists
    if (useSpeechRecognitionEvent) {
        useSpeechRecognitionEvent('result', (event) => {
            if (!activeRef.current) return;

            // Get the most recent transcript results
            const results = event.results;
            if (!results || results.length === 0) return;

            // Process the latest result segment
            const lastResult = results[results.length - 1];
            const transcript = lastResult.transcript || '';
            const spokenWords = transcript.toLowerCase().trim().split(/\s+/);

            // Clean punctuation for better matching
            const clean = (word) => word ? word.toLowerCase().replace(/[^\w\s]|_/g, "").trim() : "";

            // We only want to process words from the transcript that we haven't matched yet
            // However, speech recognition can update previous words. 
            // A better approach is to look at the whole current transcript and try to find where it matches the script.
            
            // To make it efficient and responsive, we'll iterate through the spoken words
            // starting from the last one we successfully matched in THIS transcript.
            for (let i = lastMatchedTranscriptWordIndex.current + 1; i < spokenWords.length; i++) {
                const cleanSpoken = clean(spokenWords[i]);
                if (!cleanSpoken) continue;

                // Look-ahead window to find a match (e.g., skip 8 words)
                const WINDOW_SIZE = 12; // Slightly larger window for better "catch-up"
                let foundMatch = false;

                for (let j = 0; j < WINDOW_SIZE; j++) {
                    const checkIndex = currentWordIndex.current + j;
                    const targetWord = scriptWordsRef.current[checkIndex];
                    if (!targetWord) break;

                    const cleanTarget = clean(targetWord);

                    // Exact match or Fuzzy match / Heuristic
                    const isFuzzy = cleanTarget && 
                                   cleanSpoken.length >= 2 && 
                                   (cleanSpoken === cleanTarget || 
                                    cleanTarget.startsWith(cleanSpoken) || 
                                    cleanSpoken.startsWith(cleanTarget) || 
                                    (cleanTarget.length > 3 && cleanSpoken.substring(0, 3) === cleanTarget.substring(0, 3)));

                    if (isFuzzy) {
                        // Mark current word AND all skipped words as correct
                        for (let k = currentWordIndex.current; k <= checkIndex; k++) {
                            onStatusUpdateRef.current(k, 'correct');
                        }
                        
                        onWordMatchRef.current(checkIndex);
                        currentWordIndex.current = checkIndex + 1;
                        lastMatchedTranscriptWordIndex.current = i;
                        foundMatch = true;
                        break;
                    }
                }

                if (foundMatch) {
                    // We found a match, continue to next spoken word
                    continue;
                }
            }
            
            // If the transcript is final, reset the transcript word tracker for the next segment
            if (lastResult.isFinal) {
                lastMatchedTranscriptWordIndex.current = -1;
            }
        });

        useSpeechRecognitionEvent('start', () => onListeningChange(true));
        useSpeechRecognitionEvent('end', () => onListeningChange(false));
    }

    return null;
};

export default function TeleprompterScreen() {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation();
    const route = useRoute();
    const { script } = route.params;
    const { addRecording, settings } = useScripts();

    // -- State --
    const [speed, setSpeed] = useState(settings.scrollSpeed);
    const [fontSize, setFontSize] = useState(settings.fontSize);
    const [countdown, setCountdown] = useState(null);
    const [showSpeedControl, setShowSpeedControl] = useState(false);
    const [showStyleControl, setShowStyleControl] = useState(false);

    // -- Audio Recognition State --
    const [isListening, setIsListening] = useState(false);
    const [wordStatuses, setWordStatuses] = useState([]);
    const scriptWords = useRef(script.content.trim().split(/\s+/)).current;
    const wordLayouts = useRef({}); // Stores Y positions of words for auto-scrolling

    const isSpeechAvailable = !!ExpoSpeechRecognitionModule && !!useSpeechRecognitionEvent;

    // -- Pulse Animation for Listening --
    const pulseAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        if (isListening) {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, {
                        toValue: 1.5,
                        duration: 600,
                        useNativeDriver: true,
                    }),
                    Animated.timing(pulseAnim, {
                        toValue: 1,
                        duration: 600,
                        useNativeDriver: true,
                    }),
                ])
            ).start();
        } else {
            pulseAnim.setValue(1);
        }
    }, [isListening]);

    // -- Custom Hooks --
    const {
        scrollRef,
        isPlaying,
        startPlay,
        stopPlay,
        handleScroll,
        scrollToPosition
    } = useAutoScroll(speed);

    const {
        cameraRef,
        hasPermission,
        isRecording,
        facing,
        toggleFacing,
        startRecording,
        stopRecording,
        ratio,
    } = useCameraRecording(addRecording);

    const {
        isHorizontalMode,
        animatedSize,
        panResponder,
        toggleOrientation,
    } = useTeleprompterLayout();

    const handleWordStatusUpdate = useCallback((index, status) => {
        setWordStatuses(prev => {
            const newStatuses = [...prev];
            if (newStatuses[index] !== 'correct') {
                newStatuses[index] = status;
            }
            return newStatuses;
        });
    }, []);

    const handleWordMatch = useCallback((index) => {
        // Auto-scroll to the word that was just matched
        const yPos = wordLayouts.current[index];
        if (yPos !== undefined) {
            // Scroll to 100px above the word to keep it in view
            scrollToPosition(Math.max(0, yPos - 100));
        }
    }, [scrollToPosition]);

    const startListening = async () => {
        if (!isSpeechAvailable) return;
        try {
            const result = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
            if (!result.granted) return;

            await ExpoSpeechRecognitionModule.start({
                lang: 'en-US',
                interimResults: true,
                continuous: true,
            });
        } catch (e) {
            console.error("Speech recognition failed:", e);
        }
    };

    const stopListening = () => {
        if (!isSpeechAvailable) return;
        try {
            ExpoSpeechRecognitionModule.stop();
        } catch (e) {
            console.error("Stop listening error:", e);
        }
    };

    // -- Actions --
    const startActionWithCountdown = (callback) => {
        if (settings.countdownTimer === 0) {
            callback();
            return;
        }

        setCountdown(settings.countdownTimer);
        const interval = setInterval(() => {
            setCountdown(prev => {
                if (prev <= 1) {
                    clearInterval(interval);
                    callback();
                    return null;
                }
                return prev - 1;
            });
        }, 1000);
    };

    const toggleScroll = () => {
        if (!isPlaying) {
            startPlay();
        } else {
            stopPlay();
        }
        setShowSpeedControl(false);
        setShowStyleControl(false);
    };

    const toggleRecordingAndScroll = () => {
        if (isRecording) {
            stopRecording();
            stopPlay();
            stopListening();
        } else {
            setWordStatuses(new Array(scriptWords.length).fill('pending'));

            startActionWithCountdown(() => {
                startRecording(script.title);
                // If speech recognition is available, we rely on voice-scroll
                // If not (e.g. Expo Go), we use auto-scroll
                if (!isSpeechAvailable) {
                    startPlay();
                }
                startListening();
            });
        }
        setShowSpeedControl(false);
        setShowStyleControl(false);
    };

    const changeSpeed = (modifier) => {
        setSpeed(prev => Math.max(0.5, Math.min(5, prev + modifier)));
    };

    const changeFontSize = (modifier) => {
        setFontSize(prev => Math.max(16, Math.min(80, prev + modifier)));
    };

    if (hasPermission === null) return <View style={styles.container} />;
    if (hasPermission === false) {
        return (
            <View style={styles.permissionContainer}>
                <Text style={{ color: 'white' }}>No access to camera/microphone.</Text>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <Text style={{ color: 'white' }}>Go Back</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing={facing}
                mode="video"
                zoom={0}
                ratio={ratio}
            />

            {/* Safely handle speech recognition hooks */}
            {isSpeechAvailable && (
                <SpeechRecognitionHandler
                    active={isRecording}
                    scriptWords={scriptWords}
                    onStatusUpdate={handleWordStatusUpdate}
                    onListeningChange={setIsListening}
                    onWordMatch={handleWordMatch}
                />
            )}

            <TeleprompterHeader
                onBack={() => navigation.goBack()}
                onToggleOrientation={toggleOrientation}
                isHorizontalMode={isHorizontalMode}
                insets={insets}
            />

            <CountdownOverlay countdown={countdown} />

            <TeleprompterOverlay
                isHorizontalMode={isHorizontalMode}
                animatedSize={animatedSize}
                scrollRef={scrollRef}
                handleScroll={handleScroll}
                fontSize={fontSize}
                scriptContent={script.content}
                panResponder={panResponder}
                insets={insets}
                mirrorMode={settings.mirrorMode}
                wordStatuses={wordStatuses}
                wordLayouts={wordLayouts}
            />

            {isListening && (
                <View style={[styles.voiceIndicator, { bottom: insets.bottom + 100 }]}>
                    <Animated.View style={[styles.pulse, { transform: [{ scale: pulseAnim }] }]} />
                    <Text style={styles.voiceText}>Listening...</Text>
                </View>
            )}

            {!isSpeechAvailable && isRecording && (
                <View style={[styles.warningIndicator, { bottom: insets.bottom + 100 }]}>
                    <Text style={styles.warningText}>Speech analysis unavailable in Expo Go</Text>
                </View>
            )}

            {!isHorizontalMode && <View style={{ flex: 1 }} />}

            <TeleprompterControls
                isHorizontalMode={isHorizontalMode}
                insets={insets}
                isPlaying={isPlaying}
                isRecording={isRecording}
                speed={speed}
                fontSize={fontSize}
                showSpeedControl={showSpeedControl}
                showStyleControl={showStyleControl}
                onToggleCameraFacing={toggleFacing}
                onToggleStyleControl={() => {
                    setShowStyleControl(!showStyleControl);
                    setShowSpeedControl(false);
                }}
                onToggleSpeedControl={() => {
                    setShowSpeedControl(!showSpeedControl);
                    setShowStyleControl(false);
                }}
                onToggleRecording={toggleRecordingAndScroll}
                onTogglePlay={toggleScroll}
                onChangeSpeed={changeSpeed}
                onChangeFontSize={changeFontSize}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    permissionContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: Colors.background,
    },
    backBtn: {
        marginTop: 20,
        padding: 10,
        backgroundColor: Colors.card,
        borderRadius: 8,
    },
    voiceIndicator: {
        position: 'absolute',
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.6)',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
    },
    pulse: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#FF5252',
        marginRight: 8,
    },
    voiceText: {
        color: 'white',
        fontSize: 12,
        fontWeight: 'bold',
    },
    warningIndicator: {
        position: 'absolute',
        alignSelf: 'center',
        backgroundColor: 'rgba(255,165,0,0.7)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 15,
    },
    warningText: {
        color: 'white',
        fontSize: 10,
        fontWeight: '600',
    }
});
