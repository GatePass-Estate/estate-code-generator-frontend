import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import Back from '@/src/shared/components/navigation/Back';
import { CircleLoader } from '@/src/shared/components/feedback/ScreenLoading';
import { sharedStyles } from '@/src/shared/theme/styles';
import { FilterTagIcon, SearchIcon, ViewerCaretIcon } from '@/src/assets/svgs';
import TagFilterSheet, { type TagSection } from '@/src/features/admin/components/TagFilterSheet';
import { useBroadcastViewers } from '@/src/features/admin/hooks/useBroadcastViewers';
import {
  ROLE_FILTER_OPTIONS,
  VIEWER_ROLE_LABEL,
  arrangeViewers,
  type BroadcastViewer,
  type RoleFilter,
} from '@/src/features/admin/utils/broadcastList';

export default function BroadcastViewersScreen() {
  const { broadcastId } = useLocalSearchParams<{ broadcastId?: string }>();
  const { viewers, loading, errorMessage } = useBroadcastViewers(broadcastId);

  // Empty means every role; otherwise any selected role is shown, same as the broadcast list.
  const [roles, setRoles] = useState<Exclude<RoleFilter, 'all'>[]>([]);
  const [query, setQuery] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);

  // Searching narrows by name; the role filter and the list order come from the sheet and the design.
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return arrangeViewers(viewers, roles, 'desc').filter(
      (viewer) => !term || viewer.name.toLowerCase().includes(term)
    );
  }, [viewers, roles, query]);

  // Says what caused the empty list: the search, the role filter, or both.
  const noMatchMessage =
    query.trim() && roles.length > 0
      ? 'No viewers match your search or filter.'
      : query.trim()
        ? 'No viewers match your search.'
        : 'No viewers match this filter.';

  const toggleRole = (value: RoleFilter) => {
    if (value === 'all') {
      setRoles([]);
      return;
    }
    const audience = value as Exclude<RoleFilter, 'all'>;
    setRoles((current) =>
      current.includes(audience)
        ? current.filter((role) => role !== audience)
        : [...current, audience]
    );
  };

  // Opens the same user detail screen the users list uses.
  const openViewer = (userId: string) => {
    router.push({ pathname: '/admin/users/[userId]', params: { userId } });
  };

  const sheetSections: TagSection[] = [
    {
      title: 'User Role',
      options: ROLE_FILTER_OPTIONS,
      selected: roles.length === 0 ? ['all'] : roles,
      onSelect: (value) => toggleRole(value as RoleFilter),
    },
  ];

  return (
    <SafeAreaView
      style={[sharedStyles.container, sharedStyles.modalContainer, { backgroundColor: '#F6F7F7' }]}
    >
      <Stack.Screen options={{ headerShown: false }} />

      <Back type="short-arrow" showText={false} showBorder />

      <View className="flex-row items-center justify-between mt-[19px]">
        <Text className="font-ubuntu-semibold text-primary" style={{ fontSize: 22 }}>
          Viewers
        </Text>
        <Pressable
          onPress={() => setSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Filter viewers"
          className="bg-[#EFF1F1] rounded-full size-[30px] items-center justify-center"
        >
          <FilterTagIcon color="#113E55" size={16} />
        </Pressable>
      </View>

      <View className="flex-row items-center gap-2 bg-[#EFF1F1] rounded-2xl h-9 px-4 mt-[14px]">
        <SearchIcon />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search"
          placeholderTextColor="#9B9797"
          accessibilityLabel="Search viewers"
          className="flex-1 text-[#113E55] font-inter-light text-sm p-0"
        />
      </View>

      {loading ? (
        <View className="items-center py-14">
          <CircleLoader size={32} />
        </View>
      ) : errorMessage ? (
        <Text className="text-danger font-inter-regular text-sm text-center mt-10">
          {errorMessage}
        </Text>
      ) : viewers.length === 0 ? (
        <Text className="text-[#878686] font-inter-light text-sm text-center mt-10">
          No one has viewed this broadcast yet.
        </Text>
      ) : visible.length === 0 ? (
        <Text className="text-[#878686] font-inter-light text-sm text-center mt-10">
          {noMatchMessage}
        </Text>
      ) : (
        <ScrollView className="mt-[18px]" showsVerticalScrollIndicator={false}>
          <View className="gap-2">
            {visible.map((viewer) => (
              <ViewerCard key={viewer.id} viewer={viewer} onOpen={openViewer} />
            ))}
          </View>
        </ScrollView>
      )}

      <TagFilterSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        sections={sheetSections}
      />
    </SafeAreaView>
  );
}

/** Splits viewers into rows of two, so each row shows two cards side by side. */
function ViewerCard({
  viewer,
  onOpen,
}: {
  viewer: BroadcastViewer;
  onOpen: (userId: string) => void;
}) {
  return (
    <Pressable
      onPress={() => onOpen(viewer.id)}
      accessibilityRole="button"
      accessibilityLabel={`View ${viewer.name}`}
      className="flex-row items-center justify-between bg-white rounded-[8px] px-4 py-3 min-h-[64px]"
    >
      <View className="flex-1">
        <Text
          className="text-[#113E55] font-inter-regular text-base leading-[22px]"
          numberOfLines={1}
        >
          {viewer.name}
        </Text>
        <Text className="text-[#113E55] font-inter-medium text-sm leading-[18px]">
          {VIEWER_ROLE_LABEL[viewer.role]}
        </Text>
      </View>

      {viewer.is_creator ? (
        <View className="bg-[#FFF8F5] px-3 py-1.5 rounded-[8px] items-center justify-center">
          <Text className="text-[#F46036] font-inter-medium text-sm">Creator</Text>
        </View>
      ) : (
        <ViewerCaretIcon size={32} />
      )}
    </Pressable>
  );
}
