import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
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
    onListeningChange
}) => {
    const currentWordIndex = useRef(0);

    // Reset index when starting new session
    useEffect(() => {
        if (active) {
            currentWordIndex.current = 0;
        }
    }, [active]);

    // Only call the hook if it actually exists
    if (useSpeechRecognitionEvent) {
        useSpeechRecognitionEvent('result', (event) => {
            if (!active) return;

            const transcript = event.results[0]?.transcript || '';
            const spokenWords = transcript.toLowerCase().trim().split(/\s+/);
            const lastSpokenWord = spokenWords[spokenWords.length - 1];

            if (!lastSpokenWord) return;

            const targetWord = scriptWords[currentWordIndex.current]?.toLowerCase().replace(/[.,\/#!$%\^&*;:{}=\-_`~()]/g, "");
            const cleanSpoken = lastSpokenWord.replace(/[.,\/#!$%\^&*;:{}=\-_`~()]/g, "");

            if (cleanSpoken === targetWord) {
                onStatusUpdate(currentWordIndex.current, 'correct');
                currentWordIndex.current += 1;
            } else if (targetWord && cleanSpoken.length >= targetWord.length / 2) {
                onStatusUpdate(currentWordIndex.current, 'incorrect');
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

    const isSpeechAvailable = !!ExpoSpeechRecognitionModule && !!useSpeechRecognitionEvent;

    // -- Custom Hooks --
    const {
        scrollRef,
        isPlaying,
        startPlay,
        stopPlay,
        handleScroll
    } = useAutoScroll(speed);

    const {
        cameraRef,
        hasPermission,
        isRecording,
        facing,
        toggleFacing,
        startRecording,
        stopRecording,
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
                startPlay();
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
            />

            {/* Safely handle speech recognition hooks */}
            {isSpeechAvailable && (
                <SpeechRecognitionHandler
                    active={isRecording}
                    scriptWords={scriptWords}
                    onStatusUpdate={handleWordStatusUpdate}
                    onListeningChange={setIsListening}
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
            />

            {isListening && (
                <View style={[styles.voiceIndicator, { bottom: insets.bottom + 100 }]}>
                    <View style={styles.pulse} />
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
