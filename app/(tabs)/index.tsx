import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

const getTodayString = () => {
  const today = new Date();
  return today.toISOString().split('T')[0];
};

const getYesterdayString = () => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return yesterday.toISOString().split('T')[0];
};

type Habit = {
  id: string;
  name: string;
  completedToday: boolean;
  streak: number;
  lastCompletedDate: string | null;
};

const STORAGE_KEY = 'habits';

export default function HabitsScreen() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [newHabitName, setNewHabitName] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);

  // 1. Load habits from storage on app start
  useEffect(() => {
    const loadHabits = async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          // Migrate old habits that may be missing new fields
          const migrated = parsed.map((h: any) => ({
            ...h,
            streak: h.streak ?? 0,
            lastCompletedDate: h.lastCompletedDate ?? null,
          }));
          setHabits(migrated);
        }
      } catch (error) {
        console.error('Failed to load habits:', error);
      } finally {
        setIsLoaded(true);
      }
    };
    loadHabits();
  }, []);

  // 2. Reset completedToday for habits not completed today (new day check)
  useEffect(() => {
    if (!isLoaded) return;
    const today = getTodayString();
    setHabits((prevHabits) =>
      prevHabits.map((habit) =>
        habit.lastCompletedDate !== today && habit.completedToday
          ? { ...habit, completedToday: false }
          : habit
      )
    );
  }, [isLoaded]);

  // 3. Save habits whenever they change
  useEffect(() => {
    if (!isLoaded) return;
    const saveHabits = async () => {
      try {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
      } catch (error) {
        console.error('Failed to save habits:', error);
      }
    };
    saveHabits();
  }, [habits, isLoaded]);

  const toggleHabit = (id: string) => {
    const today = getTodayString();
    const yesterday = getYesterdayString();
    setHabits((prevHabits) =>
      prevHabits.map((habit) => {
        if (habit.id !== id) return habit;
        if (habit.completedToday) {
          return {
            ...habit,
            completedToday: false,
            streak: Math.max(0, habit.streak - 1),
            lastCompletedDate: habit.streak - 1 > 0 ? yesterday : null,
          };
        }
        const newStreak = habit.lastCompletedDate === yesterday ? habit.streak + 1 : 1;
        return {
          ...habit,
          completedToday: true,
          streak: newStreak,
          lastCompletedDate: today,
        };
      })
    );
  };

  const addHabit = () => {
    if (newHabitName.trim() === '') return;
    const newHabit: Habit = {
      id: Date.now().toString(),
      name: newHabitName.trim(),
      completedToday: false,
      streak: 0,
      lastCompletedDate: null,
    };
    setHabits((prevHabits) => [...prevHabits, newHabit]);
    setNewHabitName('');
  };

  const clearStorage = async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
    setHabits([]);
  };

  const deleteHabit = (id: string, name: string) => {
    Alert.alert(
      'Delete habit?',
      `Are you sure you want to delete "${name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setHabits((prevHabits) => prevHabits.filter((habit) => habit.id !== id));
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Habit Tracker</Text>

      {/* Temporary clear button — delete this once confirmed working */}
      <TouchableOpacity onPress={clearStorage}>
        <Text style={styles.clearButton}>Clear all data (temp)</Text>
      </TouchableOpacity>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="New habit..."
          value={newHabitName}
          onChangeText={setNewHabitName}
          onSubmitEditing={addHabit}
        />
        <TouchableOpacity style={styles.addButton} onPress={addHabit}>
          <Text style={styles.addButtonText}>Add</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={habits}
        keyExtractor={(item) => item.id}
        style={styles.list}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.habitItem, item.completedToday && styles.habitCompleted]}
            onPress={() => toggleHabit(item.id)}
            onLongPress={() => deleteHabit(item.id, item.name)}
          >
            <View>
              <Text style={styles.habitText}>{item.name}</Text>
              {item.streak > 0 && (
                <Text style={styles.streakText}>
                  🔥 {item.streak} day{item.streak !== 1 ? 's' : ''}
                </Text>
              )}
            </View>
            <Text style={styles.checkmark}>{item.completedToday ? '✓' : ''}</Text>
          </TouchableOpacity>
        )}
      />

      <Text style={styles.hint}>Tip: long-press a habit to delete it</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 80,
    paddingHorizontal: 20,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  clearButton: {
    color: 'red',
    textAlign: 'center',
    marginBottom: 10,
    fontSize: 13,
  },
  inputRow: {
    flexDirection: 'row',
    marginBottom: 20,
    gap: 10,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  addButton: {
    backgroundColor: '#222',
    borderRadius: 8,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  list: {
    width: '100%',
  },
  habitItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#eee',
    marginBottom: 12,
  },
  habitCompleted: {
    backgroundColor: '#e6f9e6',
    borderColor: '#a3d9a3',
  },
  habitText: {
    fontSize: 16,
  },
  checkmark: {
    fontSize: 18,
    color: 'green',
    fontWeight: 'bold',
  },
  hint: {
    textAlign: 'center',
    color: '#999',
    fontSize: 13,
    marginTop: 10,
  },
  streakText: {
    fontSize: 13,
    color: '#ff6b35',
    marginTop: 2,
  },
});