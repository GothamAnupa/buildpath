class Profile {
  const Profile({
    required this.id,
    this.displayName,
    this.skillLevel,
    this.timezone = 'UTC',
    this.reminderTime,
    this.hoursPerDay,
    this.workingDays,
    this.notifEnabled = true,
    this.onboardingCompleted = false,
  });

  final String id;
  final String? displayName;
  final String? skillLevel; // beginner | intermediate | advanced
  final String timezone;
  final String? reminderTime; // "HH:mm:ss"
  final double? hoursPerDay;
  final List<int>? workingDays; // ISO: 1=Mon .. 7=Sun
  final bool notifEnabled;
  final bool onboardingCompleted;

  factory Profile.fromJson(Map<String, dynamic> j) => Profile(
        id: j['id'] as String,
        displayName: j['display_name'] as String?,
        skillLevel: j['skill_level'] as String?,
        timezone: (j['timezone'] as String?) ?? 'UTC',
        reminderTime: j['reminder_time'] as String?,
        hoursPerDay: (j['hours_per_day'] as num?)?.toDouble(),
        workingDays: (j['working_days'] as List?)?.cast<int>(),
        notifEnabled: (j['notif_enabled'] as bool?) ?? true,
        onboardingCompleted: (j['onboarding_completed'] as bool?) ?? false,
      );
}

const skillLevels = ['beginner', 'intermediate', 'advanced'];

/// Builds the PATCH /me body for the onboarding form.
Map<String, dynamic> onboardingPayload({
  required String displayName,
  required String skillLevel,
  required double hoursPerDay,
  required List<int> workingDays,
  required String timezone,
  required String reminderTime,
  required bool notifEnabled,
}) =>
    {
      'display_name': displayName.trim(),
      'skill_level': skillLevel,
      'hours_per_day': hoursPerDay,
      'working_days': ([...workingDays]..sort()),
      'timezone': timezone,
      'reminder_time': reminderTime,
      'notif_enabled': notifEnabled,
      'onboarding_completed': true,
    };
