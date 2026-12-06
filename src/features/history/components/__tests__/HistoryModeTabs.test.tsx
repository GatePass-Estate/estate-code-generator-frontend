import React, { act } from 'react';
import { ScrollView, Text } from 'react-native';
import TestRenderer from 'react-test-renderer';
import HistoryModeTabs from '@/src/features/history/components/HistoryModeTabs';

describe('HistoryModeTabs', () => {
  it('renders all three history tabs in a horizontal ScrollView with uniform font size', () => {
    const onChange = jest.fn();
    let renderer!: TestRenderer.ReactTestRenderer;

    act(() => {
      renderer = TestRenderer.create(<HistoryModeTabs value="visitor" onChange={onChange} />);
    });

    const scrollView = renderer.root.findByType(ScrollView);
    expect(scrollView.props.horizontal).toBe(true);
    expect(scrollView.props.showsHorizontalScrollIndicator).toBe(false);
    expect(scrollView.props.contentContainerStyle).toEqual({ gap: 8, paddingRight: 20 });

    const tabs = renderer.root.findAll(
      (node) => node.props?.accessibilityRole === 'tab' && typeof node.props?.onPress === 'function'
    );
    expect(tabs).toHaveLength(3);
    expect(tabs[0].props.accessibilityState).toEqual({ selected: true });
    expect(tabs[2].props.accessibilityState).toEqual({ selected: false });

    const labels = tabs.map((tab) => tab.findByType(Text));
    expect(labels.map((node) => node.props.children)).toEqual([
      'Guest History',
      'Resident History',
      'Subordinate History',
    ]);

    for (const label of labels) {
      expect(label.props.adjustsFontSizeToFit).toBeUndefined();
      expect(label.props.minimumFontScale).toBeUndefined();
      expect(label.props.numberOfLines).toBe(1);
      expect(label.props.className).toContain('text-caption');
      expect(label.props.className).toContain('font-inter-medium');
    }

    act(() => {
      tabs[2].props.onPress();
    });
    expect(onChange).toHaveBeenCalledWith('subordinate');

    act(() => {
      renderer.unmount();
    });
  });
});
