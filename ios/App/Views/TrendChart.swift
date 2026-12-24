import SwiftUI
import Charts
import GlukoCareCore

/// The synthetic readings so far, with the 70 and 54 mg/dl lines (ATTD 2019 / ISPAD 2022 levels, as in
/// lib/cgm-metrics.mjs). Display only; nothing here decides treatment.
struct TrendChart: View {
    let samples: [Int]
    let stale: Bool

    var body: some View {
        Chart {
            RuleMark(y: .value("Próg", 70))
                .foregroundStyle(.orange.opacity(0.6))
                .lineStyle(StrokeStyle(lineWidth: 1, dash: [4, 3]))
                .annotation(position: .top, alignment: .leading) { Text("70").font(.caption2).foregroundStyle(.orange) }
            RuleMark(y: .value("Próg", 54))
                .foregroundStyle(.red.opacity(0.6))
                .lineStyle(StrokeStyle(lineWidth: 1, dash: [4, 3]))
                .annotation(position: .bottom, alignment: .leading) { Text("54").font(.caption2).foregroundStyle(.red) }
            ForEach(Array(samples.enumerated()), id: \.offset) { i, value in
                LineMark(x: .value("Próbka", i), y: .value("mg/dl", value))
                    .interpolationMethod(.monotone)
                    .foregroundStyle(stale ? Color.gray : Color.teal)
            }
        }
        .chartYScale(domain: 40...130)
        .chartXScale(domain: 0...(DemoParameters.values.count - 1))
        .chartXAxis(.hidden)
        .accessibilityLabel("Trend odczytów demo")
    }
}
