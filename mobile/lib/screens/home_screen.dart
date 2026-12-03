import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../core/session.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../widgets/common.dart';
import '../widgets/motion.dart';
import 'book_service_screen.dart';
import 'appointment_detail_screen.dart';
import 'book_branch_screen.dart';
import 'check_in_screen.dart';
import 'queue_screen.dart';

class _HomeData {
  _HomeData(this.next, this.queue);
  final Appointment? next;
  final QueueStatus? queue;
}

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key, required this.onOpenTab});
  final void Function(int) onOpenTab;

  Future<_HomeData> _load(Session s) async {
    final list = await s.api.get('/me/appointments', query: {'scope': 'upcoming'}) as List;
    final appts = list.map((e) => Appointment.fromJson(e as Map<String, dynamic>)).where((a) => a.isBooked || a.status == 'checked_in').toList();
    appts.sort((a, b) => '${a.date} ${a.start}'.compareTo('${b.date} ${b.start}'));
    QueueStatus? q;
    try {
      q = QueueStatus.fromJson(await s.api.get('/me/queue') as Map<String, dynamic>);
      if (!q.isActive) q = null;
    } on ApiException catch (e) {
      // 404 means "not checked in", which is normal.
      if (e.statusCode != 404) rethrow;
    }
    return _HomeData(appts.isEmpty ? null : appts.first, q);
  }

  @override
  Widget build(BuildContext context) {
    final session = context.watch<Session>();
    final name = session.profile?.firstName ?? '';
    return LoadView<_HomeData>(
      load: () => _load(session),
      builder: (context, data, reload) => RefreshIndicator(
        onRefresh: reload,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          Row(children: [
            Container(
              width: 46,
              height: 46,
              decoration: const BoxDecoration(gradient: kBrandGradient, shape: BoxShape.circle),
              alignment: Alignment.center,
              child: Text(name.isEmpty ? '?' : name[0].toUpperCase(), style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 18)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('Welcome back', style: TextStyle(color: kMuted, fontSize: 14, fontWeight: FontWeight.w600)),
                Text(name.isEmpty ? 'Hello' : name, style: const TextStyle(color: kNavy, fontSize: 26, fontWeight: FontWeight.w900, height: 1.1)),
              ]),
            ),
            IconButton.filledTonal(
              tooltip: 'Menu',
              style: IconButton.styleFrom(backgroundColor: Colors.white, foregroundColor: kNavy, side: const BorderSide(color: kBorder)),
              icon: const Icon(Icons.menu),
              onPressed: () => Scaffold.of(context).openDrawer(),
            ),
          ]),
          const SizedBox(height: 20),
          if (data.queue != null) ...[
            TicketCard(q: data.queue!, onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const QueueScreen())).then((_) => reload())),
            const SizedBox(height: 20),
          ],
          FadeSlideIn(delay: const Duration(milliseconds: 80), child: Row(children: [
            Expanded(child: ActionTile(icon: Icons.add_circle_outline, label: 'Book a visit', onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const BookBranchScreen())).then((_) => reload()))),
            const SizedBox(width: 12),
            Expanded(child: ActionTile(icon: Icons.qr_code_scanner, label: "I'm here - check in", color: kNavy, onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const CheckInScreen())).then((_) => reload()))),
          ])),
          const SizedBox(height: 24),
          Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            const Text('Next visit', style: TextStyle(color: kNavy, fontSize: 17, fontWeight: FontWeight.w800)),
            TextButton(onPressed: () => onOpenTab(1), child: const Text('See all')),
          ]),
          const SizedBox(height: 4),
          if (data.next != null)
            Hoverable(child: Card(
              child: InkWell(
                borderRadius: BorderRadius.circular(18),
                hoverColor: kTeal.withValues(alpha: 0.04),
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => AppointmentDetailScreen(appointment: data.next!))).then((_) => reload()),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Row(children: [
                    DateBadge(iso: data.next!.date),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(data.next!.serviceName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16, color: kNavy)),
                        const SizedBox(height: 2),
                        Text('${data.next!.start}  -  ${data.next!.branchName}', style: const TextStyle(color: kMuted)),
                      ]),
                    ),
                    const Icon(Icons.chevron_right, color: kSubtle),
                  ]),
                ),
              ),
            ))
          else
            const Card(child: Padding(padding: EdgeInsets.all(18), child: Row(children: [Icon(Icons.event_busy, color: kSubtle), SizedBox(width: 12), Expanded(child: Text('No upcoming visits. Book one in a few taps.'))]))),
          const SizedBox(height: 28),
          Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            const Text('Our clinics', style: TextStyle(color: kNavy, fontSize: 17, fontWeight: FontWeight.w800)),
            TextButton(onPressed: () => onOpenTab(2), child: const Text('See all')),
          ]),
          const SizedBox(height: 4),
          const _ClinicStrip(),
          const SizedBox(height: 28),
        ]),
      ),
    );
  }
}

/// Horizontal strip of the clinics (live data), each with today's opening hours.
class _ClinicStrip extends StatelessWidget {
  const _ClinicStrip();

  String _today(Branch b) {
    final day = DateTime.now().weekday - 1; // 0 = Monday
    for (final h in b.hours) {
      if (h.day == day) return 'Open today ${shortTime(h.open)}-${shortTime(h.close)}';
    }
    return 'Closed today';
  }

  @override
  Widget build(BuildContext context) {
    final api = context.read<Session>().api;
    return SizedBox(
      height: 152,
      child: LoadView<List<Branch>>(
        load: () async => ((await api.get('/branches')) as List).map((e) => Branch.fromJson(e as Map<String, dynamic>)).where((b) => b.active).toList(),
        builder: (context, branches, reload) {
          if (branches.isEmpty) return const EmptyView(icon: Icons.local_hospital, text: 'No clinics are listed right now.');
          return ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(vertical: 12),
            itemCount: branches.length,
            separatorBuilder: (_, __) => const SizedBox(width: 12),
            itemBuilder: (context, i) {
              final b = branches[i];
              return SizedBox(
                width: 260,
                child: Hoverable(
                  child: Card(
                    child: InkWell(
                      borderRadius: BorderRadius.circular(18),
                      hoverColor: kTeal.withValues(alpha: 0.04),
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => BookServiceScreen(branch: b))),
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          const IconTile(icon: Icons.local_hospital_outlined),
                          const SizedBox(height: 14),
                          Text(b.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: kNavy)),
                          const SizedBox(height: 2),
                          Text(_today(b), style: const TextStyle(color: kMuted, fontSize: 13)),
                        ]),
                      ),
                    ),
                  ),
                ),
              );
            },
          );
        },
      ),
    );
  }
}
