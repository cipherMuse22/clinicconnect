import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/session.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../widgets/common.dart';
import 'book_service_screen.dart';

const _days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

String hoursSummary(List<OpeningHours> hours) {
  if (hours.isEmpty) return 'Opening hours not set';
  final sorted = [...hours]..sort((a, b) => a.day.compareTo(b.day));
  return sorted.map((h) => '${_days[h.day % 7]} ${shortTime(h.open)}-${shortTime(h.close)}').join('  ');
}

class BookBranchScreen extends StatelessWidget {
  const BookBranchScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    return Scaffold(
      appBar: AppBar(title: const Text('Choose a clinic')),
      body: LoadView<List<Branch>>(
        load: () async => ((await api.get('/branches')) as List).map((e) => Branch.fromJson(e as Map<String, dynamic>)).where((b) => b.active).toList(),
        builder: (context, branches, reload) {
          if (branches.isEmpty) return const EmptyView(icon: Icons.local_hospital, text: 'No clinics are open for booking right now.');
          return RefreshIndicator(
            onRefresh: reload,
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: branches.length,
              separatorBuilder: (_, __) => const SizedBox(height: 8),
              itemBuilder: (context, i) {
                final b = branches[i];
                return Card(
                  child: InkWell(
                    borderRadius: BorderRadius.circular(18),
                    hoverColor: kTeal.withValues(alpha: 0.04),
                    onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => BookServiceScreen(branch: b))),
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        const IconTile(icon: Icons.local_hospital_outlined),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(b.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16, color: kNavy)),
                            if (b.address != null) Padding(padding: const EdgeInsets.only(top: 2), child: Text(b.address!, style: const TextStyle(color: kMuted))),
                            Padding(padding: const EdgeInsets.only(top: 6), child: Text(hoursSummary(b.hours), style: const TextStyle(color: kSubtle, fontSize: 12.5))),
                          ]),
                        ),
                        const Icon(Icons.chevron_right, color: kSubtle),
                      ]),
                    ),
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }
}
