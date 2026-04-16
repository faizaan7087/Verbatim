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
    wordLayouts = { current: {} }, // Ref for storing word Y positions
}) => {
    const wordsWithIndices = useMemo(() => {
        const parts = scriptContent.split(/(\s+)/);
        let actualIndex = 0;
        return parts.map((part) => {
            const isWord = part.trim() !== '';
            const item = {
                text: part,
                isWord,
                actualIndex: isWord ? actualIndex : -1
            };
            if (isWord) actualIndex++;
            return item;
        });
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
                    ? { paddingBottom: 300, paddingTop: 150 } // Landscape centering
                    : { paddingBottom: 400, paddingTop: 250 } // Portrait centering
                }
                showsVerticalScrollIndicator={false}
            >
                <View style={[
                    styles.textWrapper, 
                    mirrorMode ? { transform: [{ scaleX: -1 }] } : undefined
                ]}>
                    {wordsWithIndices.map((item, index) => {
                        const { text, isWord, actualIndex } = item;

                        if (!isWord) {
                            return <Text key={index} style={[styles.teleprompterText, { fontSize }]}>{text}</Text>;
                        }

                        const status = wordStatuses[actualIndex] || 'pending';
                        
                        let color = '#FFFFFF';
                        if (status === 'correct') color = '#4CAF50'; // Green
                        if (status === 'incorrect') color = '#FF5252'; // Red

                        return (
                            <Text 
                                key={index} 
                                onLayout={(e) => {
                                    // Store the word position for auto-scrolling
                                    wordLayouts.current[actualIndex] = e.nativeEvent.layout.y;
                                }}
                                style={[
                                    styles.teleprompterText, 
                                    { fontSize, color, lineHeight: fontSize * 1.3 }
                                ]}
                            >
                                {text}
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
