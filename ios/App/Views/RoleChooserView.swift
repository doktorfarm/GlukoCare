import SwiftUI
import GlukoCareCore

/// Asked once, on the first start: whose phone is this. The answer is kept on the phone; the demo panel can change it.
struct RoleChooserView: View {
    @AppStorage(roleStorageKey) private var storedRole: String = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            Spacer()
            Text("GlukoCare").font(.largeTitle.weight(.bold)).foregroundStyle(.white)
            Text("Kto używa tego telefonu?").font(.title2.weight(.semibold)).foregroundStyle(.white)
            choice(.child, "Dziecko", "Mój czujnik: odczyt na pierwszym ekranie. Niczego nie trzeba potwierdzać.", "figure.child")
            choice(.parent, "Rodzic", "Moje dziecko: odczyt, co się dzieje i kto reaguje. Możesz też działać jako opiekun A.", "person.2")
            Text("Symulacja na danych fikcyjnych. Aplikacja niczego nie wysyła (bez SMS, push, połączeń), nie używa GPS i nie podaje dawek.")
                .font(.footnote).foregroundStyle(.white.opacity(0.6))
            Spacer()
        }
        .padding(24)
        .background(FamilyBackground())
    }

    private func choice(_ role: PhoneRole, _ title: String, _ detail: String, _ symbol: String) -> some View {
        Button { storedRole = role.rawValue } label: {
            HStack(alignment: .top, spacing: 14) {
                Image(systemName: symbol).font(.title2).frame(width: 32)
                VStack(alignment: .leading, spacing: 4) {
                    Text(title).font(.title3.weight(.bold))
                    Text(detail).font(.subheadline).multilineTextAlignment(.leading).opacity(0.8)
                }
                Spacer()
            }
            .foregroundStyle(.white)
            .famCard(tone: .plain)
        }
        .accessibilityIdentifier("wybor-" + role.rawValue)
    }
}
