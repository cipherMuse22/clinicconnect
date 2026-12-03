import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/session.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import 'about_screen.dart';
import 'appointments_screen.dart';
import 'clinics_screen.dart';
import 'home_screen.dart';
import 'notifications_screen.dart';
import 'profile_screen.dart';

class Shell extends StatefulWidget {
  const Shell({super.key});

  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  int _index = 0;
  int _unread = 0;

  @override
  void initState() {
    super.initState();
    _loadUnread();
  }

  Future<void> _loadUnread() async {
    try {
      final d = await context.read<Session>().api.get('/me/notifications/unread-count');
      if (mounted) setState(() => _unread = (d['unread'] ?? 0) as int);
    } catch (_) {}
  }

  void _go(int i) {
    setState(() => _index = i);
    _loadUnread();
  }

  Future<void> _leave({required bool toWelcome}) async {
    final session = context.read<Session>();
    final ok = await confirm(
      context,
      toWelcome ? 'Back to the welcome page?' : 'Switch account?',
      toWelcome ? 'You will be signed out and returned to the welcome page.' : 'You will be signed out so someone else can sign in.',
      yes: toWelcome ? 'Sign out' : 'Switch',
      no: 'Stay',
    );
    if (ok) await session.logout();
  }

  Widget _menuItem(IconData icon, String label, {required bool selected, required VoidCallback onTap, int badge = 0}) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
      child: Material(
        color: selected ? kTeal : Colors.transparent,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
            child: Row(children: [
              Icon(icon, size: 22, color: selected ? Colors.white : const Color(0xFF334155)),
              const SizedBox(width: 14),
              Expanded(child: Text(label, style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: selected ? Colors.white : const Color(0xFF334155)))),
              if (badge > 0) Badge(label: Text('$badge')),
            ]),
          ),
        ),
      ),
    );
  }

  Widget _sideMenu(BuildContext context) {
    final p = context.watch<Session>().profile;
    final name = p?.fullName ?? 'Patient';
    final parts = name.trim().split(RegExp(r'\s+')).where((x) => x.isNotEmpty).toList();
    final initials = parts.isEmpty ? '?' : (parts.length == 1 ? parts.first[0] : parts.first[0] + parts.last[0]).toUpperCase();
    void go(int i) {
      Navigator.pop(context);
      _go(i);
    }

    return Drawer(
      backgroundColor: const Color(0xFFF1F5F9),
      child: SafeArea(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          // Logo: asks before signing out and going back to the welcome page, like the web dashboard.
          InkWell(
            onTap: () {
              Navigator.pop(context);
              _leave(toWelcome: true);
            },
            child: const Padding(
              padding: EdgeInsets.fromLTRB(20, 18, 20, 14),
              child: Row(children: [
                Icon(Icons.local_hospital, color: kTeal, size: 28),
                SizedBox(width: 10),
                Text.rich(TextSpan(children: [
                  TextSpan(text: 'Clinic', style: TextStyle(fontWeight: FontWeight.w500)),
                  TextSpan(text: 'Connect', style: TextStyle(fontWeight: FontWeight.w900, color: kTeal)),
                ]), style: TextStyle(fontSize: 20, color: kNavy)),
              ]),
            ),
          ),
          const Padding(padding: EdgeInsets.fromLTRB(22, 6, 20, 6), child: Text('MENU', style: TextStyle(fontSize: 11, letterSpacing: 1.4, fontWeight: FontWeight.w800, color: kSubtle))),
          _menuItem(Icons.home_outlined, 'Home', selected: _index == 0, onTap: () => go(0)),
          _menuItem(Icons.event_outlined, 'Visits', selected: _index == 1, onTap: () => go(1)),
          _menuItem(Icons.local_hospital_outlined, 'Clinics', selected: _index == 2, onTap: () => go(2)),
          _menuItem(Icons.notifications_outlined, 'Alerts', selected: _index == 3, badge: _unread, onTap: () => go(3)),
          _menuItem(Icons.person_outline, 'My account', selected: _index == 4, onTap: () => go(4)),
          const Padding(padding: EdgeInsets.fromLTRB(22, 16, 20, 6), child: Text('CLINIC', style: TextStyle(fontSize: 11, letterSpacing: 1.4, fontWeight: FontWeight.w800, color: kSubtle))),
          _menuItem(Icons.info_outline, 'About ClinicConnect', selected: false, onTap: () {
            Navigator.pop(context);
            openAbout(context);
          }),
          const Spacer(),
          const Divider(height: 1, color: kBorder),
          _menuItem(Icons.swap_horiz, 'Switch account', selected: false, onTap: () {
            Navigator.pop(context);
            _leave(toWelcome: false);
          }),
          _menuItem(Icons.logout, 'Sign out', selected: false, onTap: () {
            Navigator.pop(context);
            _leave(toWelcome: true);
          }),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
            child: Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14), border: Border.all(color: kBorder)),
              child: Row(children: [
                CircleAvatar(radius: 18, backgroundColor: const Color(0xFFCBD5E1), child: Text(initials, style: const TextStyle(color: kNavy, fontWeight: FontWeight.w900, fontSize: 13))),
                const SizedBox(width: 10),
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, color: kNavy, fontSize: 14)),
                  Text(p?.email ?? '', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: kSubtle, fontSize: 12)),
                ])),
              ]),
            ),
          ),
          const Padding(padding: EdgeInsets.fromLTRB(16, 8, 16, 14), child: Center(child: CopyrightFooter())),
        ]),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    // A new key each time you switch tab makes the screen reload its data.
    final pages = <Widget>[
      HomeScreen(key: ValueKey('home$_index'), onOpenTab: _go),
      AppointmentsScreen(key: ValueKey('appts$_index')),
      ClinicsScreen(key: ValueKey('clinics$_index')),
      NotificationsScreen(key: ValueKey('notes$_index'), onChanged: _loadUnread),
      const ProfileScreen(),
    ];
    return Scaffold(
      drawer: _sideMenu(context),
      body: SafeArea(
        // On wide screens (web, tablet) keep the content in a calm centred column.
        child: Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 760), child: pages[_index])),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: _go,
        destinations: [
          const NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
          const NavigationDestination(icon: Icon(Icons.event_outlined), selectedIcon: Icon(Icons.event), label: 'Visits'),
          const NavigationDestination(icon: Icon(Icons.local_hospital_outlined), selectedIcon: Icon(Icons.local_hospital), label: 'Clinics'),
          NavigationDestination(
            icon: Badge(isLabelVisible: _unread > 0, label: Text('$_unread'), child: const Icon(Icons.notifications_outlined)),
            selectedIcon: Badge(isLabelVisible: _unread > 0, label: Text('$_unread'), child: const Icon(Icons.notifications)),
            label: 'Alerts',
          ),
          const NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'Me'),
        ],
      ),
    );
  }
}
