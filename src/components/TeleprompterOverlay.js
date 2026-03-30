import React, { useMemo } from 'react';
import { View, Text, ScrollView, Animated, StyleSheet } from 'react-native';

const TeleprompterOverlay = ({
    isHorizontalMode,
    animatedSize,
    scrollRef,
    handleScroll,
    fontSize,
    scriptContent,
    panResponder,
    insets,
    mirrorMode = false,
    wordStatuses = [], // Array of 'correct' | 'incorrect' | 'pending'
}) => {
    const words = useMemo(() => {
        // Split by whitespace but keep the whitespace for rendering
        return scriptContent.split(/(\s+)/);
    }, [scriptContent]);

    return (
        <Animated.View style={[
            styles.teleprompterOverlay,
            isHorizontalMode
                ? { width: animatedSize, height: '100%', flexDirection: 'row', paddingTop: 0 }
                : { height: animatedSize, width: '100%', flexDirection: 'column' }
        ]}>
            <ScrollView
                ref={scrollRef}
                onScroll={handleScroll}
                scrollEventThrottle={16}
                style={isHorizontalMode ? { flex: 1, paddingLeft: insets.left } : undefined}
                contentContainerStyle={isHorizontalMode
                    ? { paddingBottom: 150, paddingTop: 100 }
                    : { paddingBottom: 200, paddingTop: 40 }
                }
                showsVerticalScrollIndicator={false}
            >
                <View style={[
                    styles.textWrapper, 
                    mirrorMode ? { transform: [{ scaleX: -1 }] } : undefined
                ]}>
                    {words.map((word, index) => {
                        // Whitespace doesn't get a status
                        if (word.trim() === '') {
                            return <Text key={index} style={[styles.teleprompterText, { fontSize }]}>{word}</Text>;
                        }

                        // Map actual word index (ignoring spaces) to wordStatuses
                        const actualWordIndex = words.slice(0, index).filter(w => w.trim() !== '').length;
                        const status = wordStatuses[actualWordIndex] || 'pending';
                        
                        let color = '#FFFFFF';
                        if (status === 'correct') color = '#4CAF50'; // Green
                        if (status === 'incorrect') color = '#FF5252'; // Red

                        return (
                            <Text 
                                key={index} 
                                style={[
                                    styles.teleprompterText, 
                                    { fontSize, color, lineHeight: fontSize * 1.3 }
                                ]}
                            >
                                {word}
                            </Text>
                        );
                    })}
                </View>
            </ScrollView>

            <View {...panResponder.panHandlers} style={isHorizontalMode ? styles.dragHandleContainerHoriz : styles.dragHandleContainer}>
                <View style={isHorizontalMode ? styles.dragHandleBarHoriz : styles.dragHandleBar} />
            </View>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    teleprompterOverlay: {
        backgroundColor: 'rgba(0,0,0,0.4)',
        paddingHorizontal: 20,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.1)',
    },
    textWrapper: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    },
    teleprompterText: {
        fontWeight: '500',
    },
    dragHandleContainer: {
        height: 30,
        width: '100%',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'transparent',
    },
    dragHandleBar: {
        width: 40,
        height: 5,
        borderRadius: 3,
        backgroundColor: 'rgba(255,255,255,0.3)',
    },
    dragHandleContainerHoriz: {
        width: 30,
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'transparent',
    },
    dragHandleBarHoriz: {
        width: 5,
        height: 40,
        borderRadius: 3,
        backgroundColor: 'rgba(255,255,255,0.3)',
    },
});

export default TeleprompterOverlay;
