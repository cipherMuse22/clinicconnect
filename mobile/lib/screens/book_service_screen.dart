import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/session.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../widgets/common.dart';
import 'book_slot_screen.dart';

class BookServiceScreen extends StatelessWidget {
  const BookServiceScreen({super.key, required this.branch});
  final Branch branch;

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    return Scaffold(
      appBar: AppBar(title: Text(branch.name)),
      body: LoadView<List<ClinicService>>(
        load: () async => ((await api.get('/branches/${branch.id}/services')) as List).map((e) => ClinicService.fromJson(e as Map<String, dynamic>)).toList(),
        builder: (context, services, reload) {
          if (services.isEmpty) return const EmptyView(icon: Icons.medical_services, text: 'This clinic has no services listed yet.');
          return RefreshIndicator(
            onRefresh: reload,
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: services.length,
              separatorBuilder: (_, __) => const SizedBox(height: 8),
              itemBuilder: (context, i) {
                final s = services[i];
                final why = !s.available ? 'Currently unavailable' : (!s.inStock ? 'Temporarily out of supplies' : null);
                return Opacity(
                  opacity: s.bookable ? 1 : 0.55,
                  child: Card(
                    child: InkWell(
                      borderRadius: BorderRadius.circular(18),
                      hoverColor: kTeal.withValues(alpha: 0.04),
                      onTap: s.bookable ? () => Navigator.push(context, MaterialPageRoute(builder: (_) => BookSlotScreen(branchId: branch.id, branchName: branch.name, service: s))) : null,
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          const IconTile(icon: Icons.medical_services_outlined),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(s.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16, color: kNavy)),
                              if (s.description != null && s.description!.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 2), child: Text(s.description!, style: const TextStyle(color: kMuted))),
                              Padding(
                                padding: const EdgeInsets.only(top: 6),
                                child: Text(why ?? '${s.minutes} min', style: TextStyle(color: why == null ? kSubtle : Colors.orange.shade800, fontSize: 12.5, fontWeight: FontWeight.w600)),
                              ),
                            ]),
                          ),
                          if (s.bookable) const Icon(Icons.chevron_right, color: kSubtle),
                        ]),
                      ),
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
