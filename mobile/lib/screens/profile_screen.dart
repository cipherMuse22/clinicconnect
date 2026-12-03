import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/session.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../widgets/common.dart';
import 'about_screen.dart';

class _Me {
  _Me(this.membership, this.qr);
  final Membership membership;
  final Uint8List qr;
}

/// Account area: who you are, your membership card, switch account and sign out.
class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((x) => x.isNotEmpty).toList();
    if (parts.isEmpty) return '?';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return (parts.first[0] + parts.last[0]).toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final session = context.watch<Session>();
    final p = session.profile;
    return Scaffold(
      appBar: AppBar(title: const Text('My account')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        // Identity card
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(gradient: kBrandGradient, borderRadius: BorderRadius.circular(22)),
          child: Row(children: [
            CircleAvatar(
              radius: 30,
              backgroundColor: Colors.white,
              child: Text(_initials(p?.fullName ?? ''), style: const TextStyle(color: kTeal, fontSize: 20, fontWeight: FontWeight.w900)),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(p?.fullName ?? 'Patient', style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w800)),
                const SizedBox(height: 2),
                Text(p?.email ?? '', style: const TextStyle(color: Color(0xFFD5F2EE), fontSize: 14)),
              ]),
            ),
          ]),
        ),
        const SizedBox(height: 16),
        Card(
          child: Column(children: [
            ListTile(leading: const IconTile(icon: Icons.mail_outline), title: const Text('Email', style: TextStyle(color: kSubtle, fontSize: 12)), subtitle: Text(p?.email ?? '-', style: const TextStyle(color: kNavy, fontWeight: FontWeight.w600))),
            const Divider(height: 1, color: kBorder),
            ListTile(leading: const IconTile(icon: Icons.phone_outlined), title: const Text('Phone', style: TextStyle(color: kSubtle, fontSize: 12)), subtitle: Text((p?.phone ?? '').isEmpty ? '-' : p!.phone, style: const TextStyle(color: kNavy, fontWeight: FontWeight.w600))),
          ]),
        ),
        const SizedBox(height: 20),
        const Text('Membership card', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: kNavy)),
        const SizedBox(height: 8),
        SizedBox(
          height: 340,
          child: LoadView<_Me>(
            load: () async {
              final m = Membership.fromJson(await session.api.get('/me/membership') as Map<String, dynamic>);
              final qr = await session.api.getBytes('/me/membership/qr.png');
              return _Me(m, qr);
            },
            builder: (context, me, reload) => Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(children: [
                  Container(
                    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14), border: Border.all(color: kBorder), boxShadow: [BoxShadow(color: kNavy.withValues(alpha: 0.10), blurRadius: 18, offset: const Offset(0, 8))]),
                    padding: const EdgeInsets.all(10),
                    child: Image.memory(me.qr, width: 190, height: 190),
                  ),
                  const SizedBox(height: 10),
                  Text(me.membership.number, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: kNavy)),
                  Text('Since ${prettyDate(me.membership.issued)}  -  ${me.membership.status}', style: const TextStyle(color: kMuted)),
                  const SizedBox(height: 4),
                  const Text('Scan at reception', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: kTeal)),
                  const Text('Show this if you need help checking in.', style: TextStyle(fontSize: 12, color: kSubtle)),
                ]),
              ),
            ),
          ),
        ),
        const SizedBox(height: 16),
        Card(
          child: ListTile(
            leading: const IconTile(icon: Icons.info_outline),
            title: const Text('About ClinicConnect', style: TextStyle(fontWeight: FontWeight.w700, color: kNavy)),
            subtitle: const Text('Who we are, what we offer, where to find us'),
            trailing: const Icon(Icons.chevron_right, color: kSubtle),
            onTap: () => openAbout(context),
          ),
        ),
        const SizedBox(height: 20),
        OutlinedButton.icon(
          icon: const Icon(Icons.swap_horiz),
          label: const Text('Switch account'),
          onPressed: () async {
            if (await confirm(context, 'Switch account?', 'You will be signed out so someone else can sign in.', yes: 'Switch', no: 'Stay')) {
              await session.logout();
            }
          },
        ),
        const SizedBox(height: 10),
        FilledButton.icon(
          style: FilledButton.styleFrom(backgroundColor: const Color(0xFFB91C1C)),
          icon: const Icon(Icons.logout),
          label: const Text('Sign out'),
          onPressed: () async {
            if (await confirm(context, 'Sign out?', 'You will need to sign in again.', yes: 'Sign out', no: 'Stay')) {
              await session.logout();
            }
          },
        ),
        const SizedBox(height: 12),
      ]),
    );
  }
}
