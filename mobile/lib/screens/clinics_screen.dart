import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/session.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../widgets/common.dart';
import 'about_screen.dart' show ClinicCard;

/// Clinics tab: every branch with its address, phone and opening hours. Tap one to book there.
class ClinicsScreen extends StatelessWidget {
  const ClinicsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    return Scaffold(
      appBar: AppBar(title: const Text('Our clinics')),
      body: LoadView<List<Branch>>(
        load: () async => ((await api.get('/branches')) as List).map((e) => Branch.fromJson(e as Map<String, dynamic>)).where((b) => b.active).toList(),
        builder: (context, branches, reload) {
          if (branches.isEmpty) return const EmptyView(icon: Icons.local_hospital_outlined, text: 'No clinics are listed right now.');
          return RefreshIndicator(
            onRefresh: reload,
            child: ListView(padding: const EdgeInsets.all(16), children: [
              const Text('Find a clinic near you, check opening hours and book a visit.', style: TextStyle(color: kMuted, height: 1.4)),
              const SizedBox(height: 16),
              for (final b in branches) ClinicCard(branch: b),
            ]),
          );
        },
      ),
    );
  }
}
