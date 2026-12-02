import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:material_ui/material_ui.dart';

import '../../domain/profile.dart';
import '../auth/auth_providers.dart';

/// IANA timezone of the device; overridden in tests.
final deviceTimezoneProvider = FutureProvider<String>((ref) async {
  try {
    return (await FlutterTimezone.getLocalTimezone()).identifier;
  } catch (_) {
    return 'UTC';
  }
});

const _dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

String formatReminder(TimeOfDay t) =>
    '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}:00';

class OnboardingScreen extends ConsumerStatefulWidget {
  const OnboardingScreen({super.key});

  @override
  ConsumerState<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends ConsumerState<OnboardingScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  String? _skill;
  double _hours = 2;
  final Set<int> _days = {1, 2, 3, 4, 5};
  TimeOfDay _reminder = const TimeOfDay(hour: 19, minute: 0);
  bool _notif = true;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _pickTime() async {
    final picked = await showTimePicker(context: context, initialTime: _reminder);
    if (picked != null) setState(() => _reminder = picked);
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_days.isEmpty) {
      setState(() => _error = 'Pick at least one working day');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final tz = await ref.read(deviceTimezoneProvider.future);
      await ref.read(profileRepositoryProvider).update(onboardingPayload(
            displayName: _name.text,
            skillLevel: _skill!,
            hoursPerDay: _hours,
            workingDays: _days.toList(),
            timezone: tz,
            reminderTime: formatReminder(_reminder),
            notifEnabled: _notif,
          ));
      ref.invalidate(profileProvider); // router then moves to Home
    } on DioException catch (e) {
      final data = e.response?.data;
      setState(() => _error = (data is Map ? data['message'] as String? : null) ??
          'Could not save. Check your connection and try again.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.watch(deviceTimezoneProvider); // start resolving the device timezone early
    return Scaffold(
      appBar: AppBar(title: const Text('Set up BuildPath')),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            TextFormField(
              key: const Key('name'),
              controller: _name,
              textCapitalization: TextCapitalization.words,
              decoration: const InputDecoration(labelText: 'What should we call you?'),
              validator: (v) =>
                  (v ?? '').trim().isEmpty ? 'Enter a name' : null,
            ),
            const SizedBox(height: 16),
            DropdownButtonFormField<String>(
              key: const Key('skill'),
              initialValue: _skill,
              decoration: const InputDecoration(labelText: 'Your skill level'),
              items: [
                for (final s in skillLevels)
                  DropdownMenuItem(value: s, child: Text(s[0].toUpperCase() + s.substring(1))),
              ],
              onChanged: (v) => setState(() => _skill = v),
              validator: (v) => v == null ? 'Choose a skill level' : null,
            ),
            const SizedBox(height: 24),
            Text('Hours per day: ${_hours.toStringAsFixed(_hours % 1 == 0 ? 0 : 1)}'),
            Slider(
              key: const Key('hours'),
              value: _hours,
              min: 0.5,
              max: 12,
              divisions: 23,
              onChanged: (v) => setState(() => _hours = v),
            ),
            const SizedBox(height: 8),
            const Text('Working days'),
            Wrap(
              spacing: 8,
              children: [
                for (var i = 0; i < 7; i++)
                  FilterChip(
                    key: Key('day-${i + 1}'),
                    label: Text(_dayLabels[i]),
                    selected: _days.contains(i + 1),
                    onSelected: (on) => setState(() {
                      on ? _days.add(i + 1) : _days.remove(i + 1);
                    }),
                  ),
              ],
            ),
            const SizedBox(height: 16),
            SwitchListTile(
              key: const Key('notif'),
              contentPadding: EdgeInsets.zero,
              title: const Text('Daily reminders'),
              value: _notif,
              onChanged: (v) => setState(() => _notif = v),
            ),
            ListTile(
              key: const Key('reminder'),
              contentPadding: EdgeInsets.zero,
              title: const Text('Reminder time'),
              trailing: Text(_reminder.format(context)),
              enabled: _notif,
              onTap: _pickTime,
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Text(_error!,
                    key: const Key('onboarding-error'),
                    style: TextStyle(color: Theme.of(context).colorScheme.error)),
              ),
            const SizedBox(height: 16),
            FilledButton(
              key: const Key('finish'),
              onPressed: _busy ? null : _submit,
              child: _busy
                  ? const SizedBox(
                      height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text('Finish setup'),
            ),
          ],
        ),
      ),
    );
  }
}
