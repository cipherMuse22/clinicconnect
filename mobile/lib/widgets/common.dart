import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../core/api_client.dart';
import '../core/theme.dart';
import 'motion.dart';
import '../models/models.dart';

/// Runs [load] once, shows a spinner, an error with a retry button, or [builder] with the data.
class LoadView<T> extends StatefulWidget {
  const LoadView({super.key, required this.load, required this.builder});
  final Future<T> Function() load;
  final Widget Function(BuildContext context, T data, Future<void> Function() reload) builder;

  @override
  State<LoadView<T>> createState() => _LoadViewState<T>();
}

class _LoadViewState<T> extends State<LoadView<T>> {
  T? _data;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    reload();
  }

  Future<void> reload() async {
    if (_data == null) setState(() => _loading = true);
    try {
      final d = await widget.load();
      if (!mounted) return;
      setState(() {
        _data = d;
        _error = null;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e is ApiException ? e.message : 'Something went wrong. Please try again.';
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const SkeletonList();
    if (_error != null && _data == null) {
      return ErrorView(message: _error!, onRetry: reload);
    }
    return widget.builder(context, _data as T, reload);
  }
}

class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.message, this.onRetry});
  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.cloud_off, size: 48),
            const SizedBox(height: 12),
            Text(message, textAlign: TextAlign.center),
            if (onRetry != null) ...[
              const SizedBox(height: 16),
              FilledButton.tonal(onPressed: onRetry, child: const Text('Try again')),
            ],
          ]),
        ),
      );
}

class EmptyView extends StatelessWidget {
  const EmptyView({super.key, required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Container(
              width: 88,
              height: 88,
              decoration: const BoxDecoration(color: Color(0xFFF1F5F9), shape: BoxShape.circle),
              child: Icon(icon, size: 40, color: kSubtle),
            ),
            const SizedBox(height: 16),
            Text(text, textAlign: TextAlign.center, style: const TextStyle(fontSize: 16, height: 1.4, color: kMuted, fontWeight: FontWeight.w600)),
          ]),
        ),
      );
}

void showMessage(BuildContext context, String text) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));
}

String errorText(Object e) => e is ApiException ? e.message : 'Something went wrong. Please try again.';

Future<bool> confirm(BuildContext context, String title, String body, {String yes = 'Yes', String no = 'No'}) async {
  final r = await showDialog<bool>(
    context: context,
    builder: (c) => AlertDialog(
      title: Text(title),
      content: Text(body),
      actions: [
        TextButton(onPressed: () => Navigator.pop(c, false), child: Text(no)),
        FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(yes)),
      ],
    ),
  );
  return r == true;
}

Color statusColor(BuildContext context, String status) {
  final cs = Theme.of(context).colorScheme;
  switch (status) {
    case 'booked':
    case 'waiting':
      return cs.primary;
    case 'checked_in':
    case 'in_progress':
    case 'in_service':
    case 'called':
      return Colors.orange.shade800;
    case 'completed':
      return Colors.green.shade700;
    default:
      return cs.outline;
  }
}

class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.label, required this.status});
  final String label, status;

  @override
  Widget build(BuildContext context) {
    final c = statusColor(context, status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(border: Border.all(color: c), borderRadius: BorderRadius.circular(20)),
      child: Text(label, style: TextStyle(color: c, fontSize: 12, fontWeight: FontWeight.w600)),
    );
  }
}

// ---------------------------------------------------------------------------------------------
// Shared look: gradient cards, tiles, date badges
// ---------------------------------------------------------------------------------------------

class ActionTile extends StatelessWidget {
  const ActionTile({super.key, required this.icon, required this.label, required this.onTap, this.color = kTeal});
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Hoverable(
      child: Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(18),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        hoverColor: kTeal.withValues(alpha: 0.04),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: kBorder)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(color: color.withValues(alpha: 0.18), borderRadius: BorderRadius.circular(14)),
              child: Icon(icon, color: color, size: 26),
            ),
            const SizedBox(height: 14),
            Text(label, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: kNavy)),
          ]),
        ),
      ),
    ));
  }
}

/// "25 / Nov" block used on visit cards.
class DateBadge extends StatelessWidget {
  const DateBadge({super.key, required this.iso});
  final String iso;

  @override
  Widget build(BuildContext context) {
    final d = DateTime.tryParse(iso);
    return Container(
      width: 54,
      height: 58,
      decoration: BoxDecoration(color: kTeal.withValues(alpha: 0.10), borderRadius: BorderRadius.circular(14)),
      child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
        Text(d == null ? '-' : '${d.day}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: kTeal, height: 1.1)),
        Text(d == null ? '' : DateFormat('MMM').format(d).toUpperCase(), style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: kTeal)),
      ]),
    );
  }
}

/// Boarding-pass style "your number" ticket: white stub on top, teal number panel, notched divider.
class TicketCard extends StatelessWidget {
  const TicketCard({super.key, required this.q, this.onTap, this.large = false});
  final QueueStatus q;
  final VoidCallback? onTap;
  final bool large;

  @override
  Widget build(BuildContext context) {
    final called = q.status == 'called';
    final numberColor = called ? Colors.white : kNavy;
    final panel = called ? kTeal : Colors.white;
    final sub = called
        ? 'Please go to the nurse now'
        : (q.status == 'waiting' ? '${q.peopleAhead} ahead of you  -  about ${q.waitMinutes} min' : q.statusLabel);
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: double.infinity,
        decoration: BoxDecoration(
          color: panel,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: called ? kTeal : kBorder),
          boxShadow: [BoxShadow(color: kNavy.withValues(alpha: called ? 0.22 : 0.10), blurRadius: 28, offset: const Offset(0, 14))],
        ),
        child: Column(children: [
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
            decoration: BoxDecoration(
              color: called ? kTealDark : const Color(0xFFF1F5F9),
              borderRadius: const BorderRadius.vertical(top: Radius.circular(23)),
            ),
            child: Row(children: [
              Icon(called ? Icons.campaign : Icons.confirmation_number_outlined, size: 18, color: called ? Colors.white : kTeal),
              const SizedBox(width: 8),
              Text(called ? 'IT IS YOUR TURN' : 'YOUR NUMBER',
                  style: TextStyle(color: called ? Colors.white : kTeal, fontSize: 12, letterSpacing: 1.6, fontWeight: FontWeight.w800)),
            ]),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(20, large ? 28 : 18, 20, 10),
            child: Text(
              ticketLabel(q.number),
              style: TextStyle(color: numberColor, fontSize: large ? 76 : 46, fontWeight: FontWeight.w900, letterSpacing: -2, height: 1.05),
            ),
          ),
          // Notched tear-off line.
          SizedBox(
            height: 22,
            child: Stack(alignment: Alignment.center, children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: LayoutBuilder(builder: (context, c) {
                  final n = (c.maxWidth / 12).floor();
                  return Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: List.generate(n, (_) => Container(width: 6, height: 2, color: called ? Colors.white38 : kBorderStrong)),
                  );
                }),
              ),
              Positioned(left: -11, child: Container(width: 22, height: 22, decoration: const BoxDecoration(color: kPageBg, shape: BoxShape.circle))),
              Positioned(right: -11, child: Container(width: 22, height: 22, decoration: const BoxDecoration(color: kPageBg, shape: BoxShape.circle))),
            ]),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
            child: Text(sub, textAlign: TextAlign.center, style: TextStyle(color: called ? Colors.white : kMuted, fontSize: 15, fontWeight: FontWeight.w700)),
          ),
        ]),
      ),
    );
  }
}

/// Journey tracker: Checked in -> Called -> In visit -> Done.
class JourneyTracker extends StatelessWidget {
  const JourneyTracker({super.key, required this.status});
  final String status;

  int get _step {
    switch (status) {
      case 'called':
        return 1;
      case 'in_service':
      case 'in_progress':
        return 2;
      case 'completed':
        return 3;
      default:
        return 0;
    }
  }

  @override
  Widget build(BuildContext context) {
    const labels = ['Checked in', 'Called', 'In visit', 'Done'];
    final step = _step;
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 18, 12, 14),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          for (var i = 0; i < labels.length; i++) ...[
            Expanded(
              child: Column(children: [
                Container(
                  width: 28,
                  height: 28,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: i <= step ? kTeal : Colors.white,
                    border: Border.all(color: i <= step ? kTeal : kBorderStrong, width: 2),
                    boxShadow: i == step ? [BoxShadow(color: kTeal.withValues(alpha: 0.30), blurRadius: 0, spreadRadius: 4)] : null,
                  ),
                  child: i < step ? const Icon(Icons.check, size: 16, color: Colors.white) : (i == step ? const Icon(Icons.circle, size: 8, color: Colors.white) : null),
                ),
                const SizedBox(height: 8),
                Text(labels[i], textAlign: TextAlign.center, style: TextStyle(fontSize: 12, fontWeight: i == step ? FontWeight.w800 : FontWeight.w600, color: i <= step ? kNavy : kSubtle)),
              ]),
            ),
          ],
        ]),
      ),
    );
  }
}

/// Rounded square icon used on list cards (clinics, services).
class IconTile extends StatelessWidget {
  const IconTile({super.key, required this.icon});
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 44,
      height: 44,
      decoration: BoxDecoration(color: kTeal.withValues(alpha: 0.10), borderRadius: BorderRadius.circular(12)),
      child: Icon(icon, color: kTeal),
    );
  }
}


/// "(c) 2026 ClinicConnect ..." with the caduceus mark, used on sign-in, welcome and the side menu.
class CopyrightFooter extends StatelessWidget {
  const CopyrightFooter({super.key, this.dark = false});
  final bool dark;

  @override
  Widget build(BuildContext context) {
    return Column(mainAxisSize: MainAxisSize.min, children: [
      Opacity(opacity: 0.6, child: Image.asset('assets/caduceus.png', height: 30, errorBuilder: (_, __, ___) => const SizedBox(height: 30))),
      const SizedBox(height: 8),
      Text(
        '\u00A9 ${DateTime.now().year} ClinicConnect. All rights reserved.\nDesigned and built by Mercy Mothata.',
        textAlign: TextAlign.center,
        style: TextStyle(color: dark ? Colors.white70 : kSubtle, fontSize: 12, height: 1.5),
      ),
    ]);
  }
}
