import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch, Linking, Platform, Modal, FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';
import { useNavigation } from '@react-navigation/native';
import { useScripts } from '../context/ScriptContext';

export default function SettingsScreen() {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation();
    const { settings, updateSettings } = useScripts();

    const [modalVisible, setModalVisible] = useState(false);
    const [activeSetting, setActiveSetting] = useState(null);

    const fontSizes = [16, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80];
    const scrollSpeeds = [0.5, 0.8, 1.0, 1.2, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0];
    const countdownTimes = [0, 3, 5, 10];

    const openModal = (setting) => {
        setActiveSetting(setting);
        setModalVisible(true);
    };

    const handleSelectOption = (value) => {
        updateSettings({ [activeSetting]: value });
        setModalVisible(false);
    };

    const renderSettingItem = ({ icon, label, value, type, onPress, color = Colors.textPrimary }) => (
        <TouchableOpacity 
            style={styles.settingItem} 
            onPress={onPress}
            disabled={type === 'switch'}
        >
            <View style={styles.settingItemLeft}>
                <View style={[styles.iconContainer, { backgroundColor: Colors.actionButton }]}>
                    <Ionicons name={icon} size={20} color={Colors.primary} />
                </View>
                <Text style={[styles.settingLabel, { color }]}>{label}</Text>
            </View>
            <View style={styles.settingItemRight}>
                {type === 'switch' ? (
                    <Switch
                        value={value}
                        onValueChange={onPress}
                        trackColor={{ false: Colors.border, true: Colors.primary }}
                        thumbColor={'#FFFFFF'}
                    />
                ) : type === 'value' ? (
                    <View style={styles.valueContainer}>
                        <Text style={styles.valueText}>{value}</Text>
                        <Ionicons name="chevron-forward" size={18} color={Colors.textSecondary} />
                    </View>
                ) : (
                    <Ionicons name="chevron-forward" size={18} color={Colors.textSecondary} />
                )}
            </View>
        </TouchableOpacity>
    );

    const renderSection = (title, items) => (
        <View style={styles.section}>
            <Text style={styles.sectionTitle}>{title}</Text>
            <View style={styles.sectionContent}>
                {items.map((item, index) => (
                    <React.Fragment key={index}>
                        {renderSettingItem(item)}
                        {index < items.length - 1 && <View style={styles.separator} />}
                    </React.Fragment>
                ))}
            </View>
        </View>
    );

    const renderModalContent = () => {
        let data = [];
        let title = "";

        if (activeSetting === 'fontSize') {
            data = fontSizes.map(s => ({ label: `${s}px`, value: s }));
            title = "Default Font Size";
        } else if (activeSetting === 'scrollSpeed') {
            data = scrollSpeeds.map(s => ({ label: `x${s.toFixed(1)}`, value: s }));
            title = "Default Scroll Speed";
        } else if (activeSetting === 'countdownTimer') {
            data = countdownTimes.map(s => ({ label: s === 0 ? "No countdown" : `${s} seconds`, value: s }));
            title = "Countdown Timer";
        }

        return (
            <View style={styles.modalView}>
                <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>{title}</Text>
                    <TouchableOpacity onPress={() => setModalVisible(false)}>
                        <Ionicons name="close" size={24} color={Colors.textPrimary} />
                    </TouchableOpacity>
                </View>
                <FlatList
                    data={data}
                    keyExtractor={(item) => item.label}
                    renderItem={({ item }) => (
                        <TouchableOpacity 
                            style={styles.modalOption} 
                            onPress={() => handleSelectOption(item.value)}
                        >
                            <Text style={[
                                styles.modalOptionText,
                                settings[activeSetting] === item.value && { color: Colors.primary, fontWeight: 'bold' }
                            ]}>
                                {item.label}
                            </Text>
                            {settings[activeSetting] === item.value && (
                                <Ionicons name="checkmark" size={20} color={Colors.primary} />
                            )}
                        </TouchableOpacity>
                    )}
                />
            </View>
        );
    };

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Ionicons name="chevron-back" size={24} color={Colors.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Settings</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                {/* Subscription Section */}
                <TouchableOpacity style={styles.premiumBanner}>
                    <View style={styles.premiumInfo}>
                        <Ionicons name="ribbon" size={24} color="#FFD700" />
                        <View style={{ marginLeft: 12 }}>
                            <Text style={styles.premiumTitle}>Upgrade to Pro</Text>
                            <Text style={styles.premiumSubtitle}>Unlock unlimited recording & cloud sync</Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#FFD700" />
                </TouchableOpacity>

                {renderSection('App Settings', [
                    { 
                        icon: 'text', 
                        label: 'Default Font Size', 
                        value: `${settings.fontSize}px`, 
                        type: 'value', 
                        onPress: () => openModal('fontSize') 
                    },
                    { 
                        icon: 'speedometer-outline', 
                        label: 'Default Scroll Speed', 
                        value: `x${settings.scrollSpeed.toFixed(1)}`, 
                        type: 'value', 
                        onPress: () => openModal('scrollSpeed') 
                    },
                    { 
                        icon: 'timer-outline', 
                        label: 'Countdown Timer', 
                        value: settings.countdownTimer === 0 ? 'Off' : `${settings.countdownTimer}s`, 
                        type: 'value', 
                        onPress: () => openModal('countdownTimer') 
                    },
                    { 
                        icon: 'repeat', 
                        label: 'Mirror Mode', 
                        value: settings.mirrorMode, 
                        type: 'switch', 
                        onPress: (val) => updateSettings({ mirrorMode: val }) 
                    },
                ])}

                {renderSection('Support', [
                    { icon: 'help-circle-outline', label: 'Help Center', onPress: () => {} },
                    { icon: 'mail-outline', label: 'Contact Us', onPress: () => {} },
                    { icon: 'star-outline', label: 'Rate Verbatim', onPress: () => {} },
                    { icon: 'share-social-outline', label: 'Share with Friends', onPress: () => {} },
                ])}

                {renderSection('About', [
                    { icon: 'information-circle-outline', label: 'About Verbatim', onPress: () => {} },
                    { icon: 'shield-checkmark-outline', label: 'Privacy Policy', onPress: () => {} },
                    { icon: 'document-text-outline', label: 'Terms of Service', onPress: () => {} },
                    { icon: 'code-outline', label: 'Version', value: '1.0.0', type: 'value' },
                ])}

                <View style={styles.footer}>
                    <Text style={styles.footerText}>Made with ❤️ for Creators</Text>
                </View>
            </ScrollView>

            <Modal
                animationType="slide"
                transparent={true}
                visible={modalVisible}
                onRequestClose={() => setModalVisible(false)}
            >
                <View style={styles.centeredView}>
                    {renderModalContent()}
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.background,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
    },
    backButton: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: Colors.textPrimary,
    },
    scrollContent: {
        paddingBottom: 40,
    },
    premiumBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: Colors.card,
        margin: 16,
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#FFD700',
    },
    premiumInfo: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    premiumTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#FFD700',
    },
    premiumSubtitle: {
        fontSize: 12,
        color: Colors.textSecondary,
        marginTop: 2,
    },
    section: {
        marginTop: 24,
        paddingHorizontal: 16,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: Colors.textSecondary,
        marginBottom: 8,
        marginLeft: 4,
        textTransform: 'uppercase',
    },
    sectionContent: {
        backgroundColor: Colors.card,
        borderRadius: 16,
        overflow: 'hidden',
    },
    settingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 14,
        paddingHorizontal: 16,
    },
    settingItemLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconContainer: {
        width: 36,
        height: 36,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    settingLabel: {
        fontSize: 16,
        color: Colors.textPrimary,
    },
    settingItemRight: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    valueContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    valueText: {
        fontSize: 14,
        color: Colors.textSecondary,
        marginRight: 8,
    },
    separator: {
        height: 1,
        backgroundColor: Colors.border,
        marginLeft: 64,
    },
    footer: {
        marginTop: 40,
        alignItems: 'center',
    },
    footerText: {
        fontSize: 12,
        color: Colors.textSecondary,
    },
    centeredView: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    modalView: {
        backgroundColor: Colors.card,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 20,
        maxHeight: '60%',
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: Colors.textPrimary,
    },
    modalOption: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
    },
    modalOptionText: {
        fontSize: 16,
        color: Colors.textPrimary,
    },
});
