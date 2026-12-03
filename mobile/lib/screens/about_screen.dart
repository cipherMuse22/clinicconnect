import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/session.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../widgets/common.dart';
import '../widgets/motion.dart';
import 'book_branch_screen.dart' show hoursSummary;
import 'book_service_screen.dart';
import 'login_screen.dart';

/// "About" tab: who the clinic is, what it offers, how the app works, and where the clinics are.
/// The clinic group is fictional (portfolio project). The clinics list is live data from the API.
class AboutScreen extends StatelessWidget {
  const AboutScreen({super.key, this.publicView = false});

  /// True on the welcome page before sign-in: clinic cards then ask the person to sign in to book.
  final bool publicView;

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    return LoadView<List<Branch>>(
      load: () async => ((await api.get('/branches')) as List).map((e) => Branch.fromJson(e as Map<String, dynamic>)).where((b) => b.active).toList(),
      builder: (context, branches, reload) {
        var i = 0;
        Widget step(Widget w) => FadeSlideIn(delay: Duration(milliseconds: 70 * i++), child: w);
        return RefreshIndicator(
          onRefresh: reload,
          child: ListView(padding: const EdgeInsets.all(16), children: [
            step(const _Hero()),
            const SizedBox(height: 20),
            step(const Card(
              child: Padding(
                padding: EdgeInsets.all(20),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Care that respects your time', style: TextStyle(color: kNavy, fontSize: 18, fontWeight: FontWeight.w800)),
                  SizedBox(height: 8),
                  Text(
                    'ClinicConnect is a group of private clinics built around one idea: you should spend your time getting care, not waiting for it. '
                    'Book online, check in with a QR code, and follow your place in the queue from your phone.',
                    style: TextStyle(color: kMuted, height: 1.5),
                  ),
                ]),
              ),
            )),
            const SizedBox(height: 16),
            step(Row(children: [
              Expanded(child: _Fact(value: '${branches.length}', label: branches.length == 1 ? 'Clinic' : 'Clinics')),
              const SizedBox(width: 12),
              const Expanded(child: _Fact(value: 'QR', label: 'Fast check-in')),
              const SizedBox(width: 12),
              const Expanded(child: _Fact(value: 'Live', label: 'Queue updates')),
            ])),
            const SizedBox(height: 28),
            step(const _Heading('What we offer')),
            step(const _OfferGrid()),
            const SizedBox(height: 28),
            step(const _Heading('How it works')),
            step(const _Steps()),
            const SizedBox(height: 28),
            step(const _Heading('Our clinics')),
            const SizedBox(height: 8),
            if (branches.isEmpty)
              const EmptyView(icon: Icons.local_hospital, text: 'No clinics are listed right now.')
            else
              for (final b in branches) step(ClinicCard(branch: b, publicView: publicView)),
            const SizedBox(height: 20),
            step(const _InfoCard(
              icon: Icons.shield_outlined,
              title: 'Your privacy',
              text: 'We only use your details to provide your care and to send reminders about your visits. We ask for your consent when you register.',
            )),
            const SizedBox(height: 12),
            step(const _InfoCard(
              icon: Icons.support_agent,
              title: 'Need help?',
              text: 'Ask at the front desk of any clinic, or email help@clinicconnect.example.com.',
            )),
            const SizedBox(height: 20),
            const Center(child: Text('ClinicConnect is a fictional clinic group created for a portfolio project.', textAlign: TextAlign.center, style: TextStyle(color: kSubtle, fontSize: 12))),
            const SizedBox(height: 16),
            if (publicView) const CopyrightFooter(),
            const SizedBox(height: 16),
          ]),
        );
      },
    );
  }
}

class _Hero extends StatelessWidget {
  const _Hero();

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(22),
      child: SizedBox(
        height: 230,
        child: Stack(children: [
          Positioned.fill(child: Image.asset('assets/login-hero.jpg', fit: BoxFit.cover, alignment: Alignment.centerRight, errorBuilder: (_, __, ___) => const ColoredBox(color: kNavy))),
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [kNavy.withValues(alpha: 0.96), kNavy.withValues(alpha: 0.72), kTeal.withValues(alpha: 0.30)],
                  begin: Alignment.centerLeft,
                  end: Alignment.centerRight,
                ),
              ),
            ),
          ),
          const Padding(
            padding: EdgeInsets.all(24),
            child: Column(mainAxisAlignment: MainAxisAlignment.end, crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('ABOUT US', style: TextStyle(color: Color(0xFF6CC4BC), fontSize: 12, letterSpacing: 1.6, fontWeight: FontWeight.w700)),
              SizedBox(height: 6),
              Text('Less waiting.\nBetter care.', style: TextStyle(color: Colors.white, fontSize: 30, fontWeight: FontWeight.w800, height: 1.12)),
            ]),
          ),
        ]),
      ),
    );
  }
}

class _Heading extends StatelessWidget {
  const _Heading(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => Padding(padding: const EdgeInsets.only(bottom: 10), child: Text(text, style: const TextStyle(color: kNavy, fontSize: 18, fontWeight: FontWeight.w800)));
}

class _Fact extends StatelessWidget {
  const _Fact({required this.value, required this.label});
  final String value, label;

  @override
  Widget build(BuildContext context) {
    return Hoverable(
      child: Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 8),
          child: Column(children: [
            Text(value, style: const TextStyle(color: kTeal, fontSize: 24, fontWeight: FontWeight.w800)),
            const SizedBox(height: 2),
            Text(label, textAlign: TextAlign.center, style: const TextStyle(color: kMuted, fontSize: 12.5)),
          ]),
        ),
      ),
    );
  }
}

class _OfferGrid extends StatelessWidget {
  const _OfferGrid();

  static const _items = <(IconData, String, String)>[
    (Icons.vaccines_outlined, 'Vaccinations', 'Adult and seasonal flu shots'),
    (Icons.monitor_heart_outlined, 'Health screening', 'Blood pressure, glucose, cholesterol'),
    (Icons.medical_services_outlined, 'Nurse consultations', 'Everyday care with a qualified nurse'),
    (Icons.notifications_active_outlined, 'Reminders', 'A nudge before every visit'),
  ];

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (context, c) {
      final w = (c.maxWidth - 12) / 2;
      return Wrap(spacing: 12, runSpacing: 12, children: [
        for (final it in _items)
          SizedBox(
            width: w,
            child: Hoverable(
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    IconTile(icon: it.$1),
                    const SizedBox(height: 12),
                    Text(it.$2, style: const TextStyle(color: kNavy, fontWeight: FontWeight.w700, fontSize: 15)),
                    const SizedBox(height: 4),
                    Text(it.$3, style: const TextStyle(color: kMuted, fontSize: 13, height: 1.35)),
                  ]),
                ),
              ),
            ),
          ),
      ]);
    });
  }
}

class _Steps extends StatelessWidget {
  const _Steps();

  static const _steps = <(String, String)>[
    ('Book', 'Choose a clinic, a service and a time that suits you.'),
    ('Check in', 'Scan the clinic QR code or type your reference when you arrive.'),
    ('Wait with updates', 'See your ticket number and how many people are ahead of you.'),
    ('Get care', 'The nurse calls your number. Your visit is recorded for next time.'),
  ];

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
        child: Column(children: [
          for (var i = 0; i < _steps.length; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: 14),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Container(
                  width: 32,
                  height: 32,
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(color: kNavy, shape: BoxShape.circle),
                  child: Text('${i + 1}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(_steps[i].$1, style: const TextStyle(color: kNavy, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 2),
                    Text(_steps[i].$2, style: const TextStyle(color: kMuted, height: 1.4)),
                  ]),
                ),
              ]),
            ),
        ]),
      ),
    );
  }
}

class ClinicCard extends StatelessWidget {
  const ClinicCard({super.key, required this.branch, this.publicView = false});
  final Branch branch;
  final bool publicView;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Hoverable(
        child: Card(
          child: InkWell(
            borderRadius: BorderRadius.circular(18),
            hoverColor: kTeal.withValues(alpha: 0.04),
            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => publicView ? const LoginScreen() : BookServiceScreen(branch: branch))),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const IconTile(icon: Icons.local_hospital_outlined),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(branch.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16, color: kNavy)),
                    if (branch.address != null) Padding(padding: const EdgeInsets.only(top: 2), child: Text(branch.address!, style: const TextStyle(color: kMuted))),
                    if (branch.phone != null) Padding(padding: const EdgeInsets.only(top: 2), child: Text(branch.phone!, style: const TextStyle(color: kMuted))),
                    Padding(padding: const EdgeInsets.only(top: 8), child: Text(hoursSummary(branch.hours), style: const TextStyle(color: kSubtle, fontSize: 12.5))),
                    const SizedBox(height: 10),
                    Text(publicView ? 'Sign in to book  >' : 'Book here  >', style: const TextStyle(color: kTeal, fontWeight: FontWeight.w700, fontSize: 13)),
                  ]),
                ),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

class _InfoCard extends StatelessWidget {
  const _InfoCard({required this.icon, required this.title, required this.text});
  final IconData icon;
  final String title, text;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          IconTile(icon: icon),
          const SizedBox(width: 14),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(color: kNavy, fontWeight: FontWeight.w700)),
              const SizedBox(height: 2),
              Text(text, style: const TextStyle(color: kMuted, height: 1.4)),
            ]),
          ),
        ]),
      ),
    );
  }
}


/// About ClinicConnect now lives behind the Me tab and the Home shortcuts, not in the bottom navigation.
void openAbout(BuildContext context) {
  Navigator.push(
    context,
    MaterialPageRoute(builder: (_) => Scaffold(appBar: AppBar(title: const Text('About ClinicConnect')), body: const AboutScreen())),
  );
}
