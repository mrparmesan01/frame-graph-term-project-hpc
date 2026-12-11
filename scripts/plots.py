import csv
import json
from dataclasses import dataclass

import matplotlib.pyplot as plt
import numpy as np


@dataclass
class CaptureMetrics:
    name: str
    cmd_buffer_ms: float
    queue_submit_ms: float
    trace_duration_ms: float
    pixel_warp_occupancy_pct: float | None = None
    notes: str = ""


def compare_captures(non_overlap: CaptureMetrics, overlap: CaptureMetrics) -> list[dict]:
    rows = []

    metrics = [
        ("VkCommandBuffer (0)", non_overlap.cmd_buffer_ms, overlap.cmd_buffer_ms, "ms"),
        ("vkQueueSubmit (0)", non_overlap.queue_submit_ms, overlap.queue_submit_ms, "ms"),
        ("Trace Duration (Summary)", non_overlap.trace_duration_ms, overlap.trace_duration_ms, "ms"),
    ]

    if (
        non_overlap.pixel_warp_occupancy_pct is not None
        and overlap.pixel_warp_occupancy_pct is not None
    ):
        metrics.append((
            "Pixel Warp Occupancy",
            non_overlap.pixel_warp_occupancy_pct,
            overlap.pixel_warp_occupancy_pct,
            "%",
        ))

    for label, base_val, comp_val, unit in metrics:
        delta = comp_val - base_val
        pct_change = ((delta / base_val) * 100.0) if base_val != 0 else float("nan")
        ratio = (comp_val / base_val) if base_val != 0 else float("nan")
        rows.append({
            "metric": label,
            "unit": unit,
            "non_overlap": base_val,
            "overlap": comp_val,
            "delta_overlap_minus_non_overlap": round(delta, 4),
            "pct_change_vs_non_overlap": round(pct_change, 2),
            "ratio_overlap_to_non_overlap": round(ratio, 3),
        })

    return rows


def print_comparison_table(rows: list[dict]) -> None:
    headers = [
        "Metric",
        "Unit",
        "Non-Overlap",
        "Overlap",
        "Delta (O - NO)",
        "% Change vs NO",
        "Ratio (O / NO)",
    ]
    formatted = [
        [
            r["metric"],
            r["unit"],
            f"{r['non_overlap']}",
            f"{r['overlap']}",
            f"{r['delta_overlap_minus_non_overlap']:+g}",
            f"{r['pct_change_vs_non_overlap']:+.2f}%",
            f"{r['ratio_overlap_to_non_overlap']:.3f}x",
        ]
        for r in rows
    ]

    col_widths = [
        max(len(headers[i]), *(len(row[i]) for row in formatted))
        for i in range(len(headers))
    ]

    def fmt_row(vals: list[str]) -> str:
        return " | ".join(vals[i].ljust(col_widths[i]) for i in range(len(vals)))

    print(fmt_row(headers))
    print("-+-".join("-" * w for w in col_widths))
    for r in formatted:
        print(fmt_row(r))


def export_results(
    rows: list[dict],
    csv_path: str = "barrier_comparison.csv",
    json_path: str = "barrier_comparison.json",
) -> None:
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)

    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(rows, f, indent=2)


def plot_comparison(
    rows: list[dict],
    output_path: str = "barrier_comparison.png",
    show: bool = False,
) -> None:
    ms_rows = [r for r in rows if r["unit"] == "ms"]
    occ_rows = [r for r in rows if r["unit"] == "%"]

    has_occ = len(occ_rows) > 0
    fig, axes = plt.subplots(
        1,
        2 if has_occ else 1,
        figsize=(13.2, 5.4) if has_occ else (8.0, 5.2),
        dpi=200,
        gridspec_kw={"width_ratios": [2.5, 1.1]} if has_occ else None,
    )
    if not has_occ:
        axes = [axes]

    no_color = "#4C78A8"
    ov_color = "#F58518"

    # Left subplot: Timing metrics (ms)
    ax_ms = axes[0]
    labels_ms = [r["metric"] for r in ms_rows]
    no_ms = [r["non_overlap"] for r in ms_rows]
    ov_ms = [r["overlap"] for r in ms_rows]
    pct_ms = [r["pct_change_vs_non_overlap"] for r in ms_rows]

    x_ms = np.arange(len(labels_ms))
    width = 0.36

    bars_no = ax_ms.bar(x_ms - width / 2, no_ms, width, label="Non-Overlap", color=no_color)
    bars_ov = ax_ms.bar(x_ms + width / 2, ov_ms, width, label="Overlap", color=ov_color)

    ax_ms.set_title("Execution & Capture Timings (ms)")
    ax_ms.set_ylabel("GPU Trace Duration (ms)")
    ax_ms.set_xticks(x_ms)
    ax_ms.set_xticklabels(labels_ms, rotation=12, ha="right")
    ax_ms.grid(axis="y", linestyle="--", alpha=0.35)
    ax_ms.set_axisbelow(True)
    ax_ms.legend(frameon=True)

    max_ms = max(no_ms + ov_ms) if (no_ms + ov_ms) else 1.0
    ax_ms.set_ylim(0, max_ms * 1.28)
    if len(x_ms) > 0:
        ax_ms.set_xlim(-0.6, len(x_ms) - 0.35)

    for b in bars_no:
        h = b.get_height()
        ax_ms.annotate(
            f"{h:.2f} ms",
            xy=(b.get_x() + b.get_width() / 2, h),
            xytext=(0, 4),
            textcoords="offset points",
            ha="center",
            va="bottom",
            fontsize=8.5,
        )

    for b, pct in zip(bars_ov, pct_ms):
        h = b.get_height()
        label_txt = f"{h:.2f} ms\n({pct:+.1f}%)" if pct == pct else f"{h:.2f} ms"
        ax_ms.annotate(
            label_txt,
            xy=(b.get_x() + b.get_width() / 2, h),
            xytext=(0, 4),
            textcoords="offset points",
            ha="center",
            va="bottom",
            fontsize=8.5,
            fontweight="bold",
        )

    # Right subplot: Occupancy metrics (%)
    if has_occ:
        ax_occ = axes[1]
        r_occ = occ_rows[0]
        occ_vals = [r_occ["non_overlap"], r_occ["overlap"]]
        occ_labels = ["Non-Overlap", "Overlap"]

        bars_occ = ax_occ.bar(
            occ_labels,
            occ_vals,
            width=0.45,
            color=[no_color, ov_color],
        )
        ax_occ.set_title(r_occ["metric"])
        ax_occ.set_ylabel("Occupancy (%)")
        ax_occ.grid(axis="y", linestyle="--", alpha=0.35)
        ax_occ.set_axisbelow(True)

        max_occ = max(occ_vals) if occ_vals else 1.0
        ax_occ.set_ylim(0, max_occ * 1.32)

        for i, b in enumerate(bars_occ):
            h = b.get_height()
            suffix = f"\n({r_occ['pct_change_vs_non_overlap']:+.1f}%)" if i == 1 else ""
            ax_occ.annotate(
                f"{h:.1f}%{suffix}",
                xy=(b.get_x() + b.get_width() / 2, h),
                xytext=(0, 4),
                textcoords="offset points",
                ha="center",
                va="bottom",
                fontsize=8.5,
                fontweight="bold" if i == 1 else "normal",
            )

    fig.suptitle(
        "Barrier Synchronization: Non-Overlap vs. Overlap",
        fontsize=12,
        fontweight="bold",
    )
    fig.tight_layout(rect=[0, 0, 1, 0.94])
    fig.savefig(output_path, dpi=200)
    if show:
        plt.show()
    plt.close(fig)


if __name__ == "__main__":
    # Updated from Comp3.ngfx-gputrace-comp: NEW_NON_OVERLAP (0.80 ms) vs NEW_OVERLAP (0.87 ms)
    non_overlap_slide = CaptureMetrics(
        name="NEW_NON_OVERLAP (Nsight Trace)",
        cmd_buffer_ms=0.17,
        queue_submit_ms=0.19,
        trace_duration_ms=0.80,
        pixel_warp_occupancy_pct=1.6,
        notes="NEW_NON_OVERLAP.ngfx-gputrace (Frame 0 active: 0.20ms)",
    )
    overlap_slide = CaptureMetrics(
        name="NEW_OVERLAP (Nsight Trace)",
        cmd_buffer_ms=0.22,
        queue_submit_ms=0.23,
        trace_duration_ms=0.87,
        pixel_warp_occupancy_pct=2.8,
        notes="NEW_OVERLAP.ngfx-gputrace (Frame 0 active: 0.24ms)",
    )

    comparison_rows = compare_captures(non_overlap_slide, overlap_slide)
    print_comparison_table(comparison_rows)
    export_results(comparison_rows)
    plot_comparison(comparison_rows, output_path="barrier_comparison.png", show=False)
    print("\nSaved barrier_comparison.csv, barrier_comparison.json, and barrier_comparison.png")