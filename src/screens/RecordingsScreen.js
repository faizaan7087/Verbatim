import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as MediaLibrary from 'expo-media-library';
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Colors } from '../constants/Colors';
import { useScripts } from '../context/ScriptContext';
import VideoPlaybackModal from '../components/VideoPlaybackModal';

export default function RecordingsScreen() {
    const insets = useSafeAreaInsets();
    const { recordings, deleteRecording } = useScripts();
    const [activeVideo, setActiveVideo] = useState(null);
    const [savingId, setSavingId] = useState(null);

    const handleDelete = (id, title) => {
        Alert.alert(
            "Delete Recording",
            `Are you sure you want to delete the recording for "${title}"?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: () => deleteRecording(id)
                }
            ]
        );
    };

    const handleSaveToGallery = async (videoUri, id) => {
        try {
            setSavingId(id);
            
            // Verify file exists using new File API
            const videoFile = new File(videoUri);
            if (!videoFile.exists) {
                Alert.alert("Error", "The video file was not found on this device.");
                return;
            }

            const useSharingFallback = async () => {
                const canShare = await Sharing.isAvailableAsync();
                if (canShare) {
                    await Sharing.shareAsync(videoUri, {
                        mimeType: 'video/mp4',
                        dialogTitle: 'Save Video',
                    });
                }
            };

            try {
                // saveToLibraryAsync is the most direct 'just save' method
                await MediaLibrary.saveToLibraryAsync(videoUri);
                Alert.alert("Success", "Video saved to your gallery!");
                
                // Still try to add to specific album if possible
                try {
                    const asset = await MediaLibrary.createAssetAsync(videoUri);
                    const album = await MediaLibrary.getAlbumAsync('Verbatim');
                    if (!album) await MediaLibrary.createAlbumAsync('Verbatim', asset, false);
                    else await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
                } catch (e) { /* ignore album-specific errors */ }

            } catch (error) {
                console.warn("Direct save failed, using fallback:", error);
                await useSharingFallback();
            }
        } catch (error) {
            console.error("Error saving:", error);
            Alert.alert("Error", "Could not save video.");
        } finally {
            setSavingId(null);
        }
    };

    const renderRecordingCard = ({ item }) => (
        <TouchableOpacity
            style={styles.cardContainer}
            activeOpacity={0.7}
            onPress={() => setActiveVideo(item)}
        >
            <View style={styles.iconContainer}>
                <Ionicons name="videocam" size={24} color={Colors.primary} />
            </View>

            <View style={styles.textContainer}>
                <Text style={styles.title} numberOfLines={1}>
                    {item.title}
                </Text>
                <Text style={styles.subtitle} numberOfLines={1}>
                    {item.date} • {item.time}
                </Text>
            </View>

            <TouchableOpacity 
                style={styles.actionButton} 
                onPress={() => handleSaveToGallery(item.uri, item.id)}
                disabled={savingId !== null}
            >
                {savingId === item.id ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                ) : (
                    <Ionicons name="download-outline" size={24} color={Colors.primary} />
                )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton} onPress={() => handleDelete(item.id, item.title)}>
                <Ionicons name="trash-outline" size={24} color="#FF6B6B" />
            </TouchableOpacity>
        </TouchableOpacity>
    );

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <Text style={styles.headerTitle}>Gallery</Text>

            {recordings.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <Ionicons name="film-outline" size={64} color={Colors.textSecondary} />
                    <Text style={styles.emptyText}>No recordings yet.</Text>
                    <Text style={styles.emptySubtext}>Head to the teleprompter to record your first video.</Text>
                </View>
            ) : (
                <FlatList
                    data={recordings}
                    keyExtractor={(item) => item.id}
                    renderItem={renderRecordingCard}
                    contentContainerStyle={styles.listContainer}
                    showsVerticalScrollIndicator={false}
                />
            )}

            <VideoPlaybackModal
                video={activeVideo}
                onClose={() => setActiveVideo(null)}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.background,
    },
    headerTitle: {
        fontSize: 28,
        fontWeight: 'bold',
        color: Colors.textPrimary,
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 20,
    },
    listContainer: {
        paddingHorizontal: 20,
        paddingBottom: 100,
    },
    cardContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.card,
        borderRadius: 16,
        paddingVertical: 16,
        paddingHorizontal: 16,
        marginBottom: 12,
    },
    iconContainer: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(255, 87, 34, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    textContainer: {
        flex: 1,
        justifyContent: 'center',
    },
    title: {
        color: Colors.textPrimary,
        fontSize: 16,
        fontWeight: '700',
        marginBottom: 4,
    },
    subtitle: {
        color: Colors.textSecondary,
        fontSize: 13,
    },
    actionButton: {
        padding: 8,
        marginLeft: 8,
        justifyContent: 'center',
        alignItems: 'center',
        minWidth: 40,
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 40,
        marginTop: -100,
    },
    emptyText: {
        color: Colors.textPrimary,
        fontSize: 20,
        fontWeight: 'bold',
        marginTop: 16,
        marginBottom: 8,
    },
    emptySubtext: {
        color: Colors.textSecondary,
        fontSize: 15,
        textAlign: 'center',
        lineHeight: 22,
    },
});
