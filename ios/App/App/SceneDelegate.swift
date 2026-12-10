import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = WorkvueBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

// MARK: - WORKVUE native bridge (kept in an existing source file so the Xcode project needs no edits)

import CoreLocation
import Security

class WorkvueBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WorkvueSessionPlugin())
        bridge?.registerPluginInstance(WorkvueLocationPlugin())
    }
}

/// Device-only Keychain storage; never synced to iCloud or included in backups.
enum WorkvueVault {
    private static let service = "com.skapare.workvue.vault"
    private static let lock = NSLock()
    private static func query(_ key: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: key]
    }
    static func get(_ key: String) -> String? {
        lock.lock(); defer { lock.unlock() }
        var q = query(key); q[kSecReturnData as String] = true; q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: AnyObject?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }
    @discardableResult static func set(_ key: String, _ value: String) -> Bool {
        lock.lock(); defer { lock.unlock() }
        SecItemDelete(query(key) as CFDictionary)
        var q = query(key); q[kSecValueData as String] = Data(value.utf8)
        q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        return SecItemAdd(q as CFDictionary, nil) == errSecSuccess
    }
    static func replaceIfUnchanged(_ key: String, _ old: String, _ value: String) -> Bool {
        guard get(key) == old else { return false }; return set(key, value)
    }
    static func remove(_ key: String) { lock.lock(); SecItemDelete(query(key) as CFDictionary); lock.unlock() }
}

enum WorkvueApi {
    static func trustedEndpoint(_ endpoint: String) -> Bool {
        guard let u = URL(string: endpoint), u.scheme == "https", u.port == nil, let host = u.host else { return false }
        return ["skapare.app", "hr.skapare.app"].contains(host) && u.path == "/api/public/mobile/v1/location"
    }
    /// Synchronous on a background queue only; no redirects followed, bounded response.
    static func post(_ endpoint: String, token: String?, apiKey: String?, body: [String: Any]) throws -> [String: Any] {
        guard let url = URL(string: endpoint) else { throw err("Invalid endpoint") }
        var r = URLRequest(url: url, timeoutInterval: 10); r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let token = token { r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let apiKey = apiKey { r.setValue(apiKey, forHTTPHeaderField: "apikey") }
        r.httpBody = try JSONSerialization.data(withJSONObject: body)
        let done = DispatchSemaphore(value: 0); var result: (Data?, URLResponse?, Error?) = (nil, nil, nil)
        URLSession(configuration: .ephemeral, delegate: NoRedirect(), delegateQueue: nil).dataTask(with: r) { d, resp, e in result = (d, resp, e); done.signal() }.resume()
        done.wait()
        guard let http = result.1 as? HTTPURLResponse, (200..<300).contains(http.statusCode), let data = result.0, data.count < 200_000,
              let json = try JSONSerialization.jsonObject(with: data) as? [String: Any] else { throw err("Authorized connection failed") }
        return json
    }
    static func err(_ m: String) -> NSError { NSError(domain: "WORKVUE", code: 1, userInfo: [NSLocalizedDescriptionKey: m]) }
    final class NoRedirect: NSObject, URLSessionTaskDelegate {
        func urlSession(_ s: URLSession, task: URLSessionTask, willPerformHTTPRedirection r: HTTPURLResponse, newRequest: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) { completionHandler(nil) }
    }
}

@objc(WorkvueSessionPlugin)
class WorkvueSessionPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "WorkvueSessionPlugin"
    let jsName = "WorkvueSession"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "notificationsConfigured", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
    ]
    private func scoped(_ call: CAPPluginCall) -> String? {
        var host: String?
        DispatchQueue.main.sync { host = self.bridge?.webView?.url?.host }
        guard let h = host else { return nil }
        return "\(h)/\(call.getString("key") ?? "wv-native-session")"
    }
    @objc func notificationsConfigured(_ call: CAPPluginCall) {
        var linked = false
        #if canImport(FirebaseMessaging)
        linked = true
        #endif
        call.resolve(["configured": linked && Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") != nil])
    }
    @objc func get(_ call: CAPPluginCall) {
        guard let k = scoped(call) else { return call.reject("Device secure storage unavailable; sign in again") }
        call.resolve(["value": WorkvueVault.get(k) as Any])
    }
    @objc func set(_ call: CAPPluginCall) {
        guard let v = call.getString("value") else { return call.reject("Value required") }
        guard let k = scoped(call), WorkvueVault.set(k, v) else { return call.reject("Could not save the secure session") }
        call.resolve()
    }
    @objc func remove(_ call: CAPPluginCall) {
        if let k = scoped(call) { WorkvueVault.remove(k) }
        WorkvueTracker.shared.stop(); WorkvueVault.remove("tracking.config"); call.resolve()
    }
}

/// Fail closed like Android: the server authorizes every capture; no offline collection.
final class WorkvueTracker: NSObject, CLLocationManagerDelegate {
    static let shared = WorkvueTracker()
    let manager = CLLocationManager()
    private let worker = DispatchQueue(label: "workvue.tracking")
    private(set) var running = false
    private var nextCapture: TimeInterval = 0
    private var deadline: TimeInterval = 0
    private var busy = false
    private var stopTimer: Timer?
    var authChanged: (() -> Void)?

    override init() { super.init(); manager.delegate = self }
    private func uptime() -> TimeInterval { ProcessInfo.processInfo.systemUptime }

    func start() {
        DispatchQueue.main.async {
            self.running = true; self.nextCapture = 0; self.deadline = 0
            self.manager.desiredAccuracy = kCLLocationAccuracyBest
            self.manager.distanceFilter = kCLDistanceFilterNone
            self.manager.activityType = .otherNavigation
            self.manager.pausesLocationUpdatesAutomatically = false
            self.manager.allowsBackgroundLocationUpdates = true
            self.manager.showsBackgroundLocationIndicator = true
            self.manager.startUpdatingLocation()
        }
    }
    func stop() {
        DispatchQueue.main.async {
            self.running = false; self.stopTimer?.invalidate(); self.stopTimer = nil
            self.manager.stopUpdatingLocation(); self.manager.allowsBackgroundLocationUpdates = false
        }
    }
    func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
        if running && m.authorizationStatus != .authorizedAlways { stop() }
        authChanged?()
    }
    func locationManager(_ m: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard running, !busy, let loc = locations.last, uptime() >= nextCapture else { return }
        // Reject cached or imprecise fixes and anything captured after the authorized window.
        guard abs(loc.timestamp.timeIntervalSinceNow) < 30, loc.horizontalAccuracy >= 0 else { return }
        if #available(iOS 15.0, *), loc.sourceInformation?.isSimulatedBySoftware == true { return }
        busy = true
        worker.async { self.capture(loc); DispatchQueue.main.async { self.busy = false } }
    }
    private func session(_ config: [String: Any]) throws -> [String: Any] {
        guard let key = config["sessionKey"] as? String, let saved = WorkvueVault.get(key),
              var s = try JSONSerialization.jsonObject(with: Data(saved.utf8)) as? [String: Any] else { throw WorkvueApi.err("Signed out") }
        if (s["expires_at"] as? Double ?? 0) <= Date().timeIntervalSince1970 + 60 {
            guard let authUrl = config["authUrl"] as? String, let u = URL(string: authUrl), u.scheme == "https", u.host?.hasSuffix(".supabase.co") == true,
                  let refresh = s["refresh_token"] as? String else { throw WorkvueApi.err("Invalid authentication host") }
            var r = try WorkvueApi.post(authUrl + "/auth/v1/token?grant_type=refresh_token", token: nil, apiKey: config["publicKey"] as? String, body: ["refresh_token": refresh])
            r["expires_at"] = Date().timeIntervalSince1970 + (r["expires_in"] as? Double ?? 0)
            let next = String(data: try JSONSerialization.data(withJSONObject: r), encoding: .utf8) ?? ""
            guard running, WorkvueVault.replaceIfUnchanged(key, saved, next) else { throw WorkvueApi.err("Session changed") }
            s = r
        }
        return s
    }
    private func capture(_ loc: CLLocation) {
        do {
            guard let raw = WorkvueVault.get("tracking.config"),
                  let config = try JSONSerialization.jsonObject(with: Data(raw.utf8)) as? [String: Any],
                  let endpoint = config["endpoint"] as? String, WorkvueApi.trustedEndpoint(endpoint),
                  let deviceId = config["deviceId"] as? String, manager.authorizationStatus == .authorizedAlways else { return stop() }
            guard let token = try session(config)["access_token"] as? String else { return stop() }
            let asked = uptime()
            let auth = try WorkvueApi.post(endpoint, token: token, apiKey: nil, body: ["action": "health", "device_id": deviceId, "permission": "background", "running": true, "pending_count": 0])
            guard auth["start_allowed"] as? Bool == true, let sessionId = auth["session_id"] as? String,
                  let stopAt = auth["stop_at"] as? String, let serverTime = auth["server_time"] as? String else { return stop() }
            let iso = ISO8601DateFormatter(); iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            let plain = ISO8601DateFormatter()
            guard let stopDate = iso.date(from: stopAt) ?? plain.date(from: stopAt), let serverDate = iso.date(from: serverTime) ?? plain.date(from: serverTime) else { return stop() }
            // Monotonic deadline: a changed phone clock never extends the authorized window.
            let window = stopDate.timeIntervalSince(serverDate) - (uptime() - asked)
            guard window > 0 else { return stop() }
            deadline = uptime() + window
            DispatchQueue.main.async { self.stopTimer?.invalidate(); self.stopTimer = Timer.scheduledTimer(withTimeInterval: window, repeats: false) { _ in self.stop() } }
            nextCapture = uptime() + max(1, auth["interval_minutes"] as? Double ?? 3) * 60
            guard running, uptime() < deadline else { return }
            let point: [String: Any] = ["id": UUID().uuidString.lowercased(), "lat": loc.coordinate.latitude, "lng": loc.coordinate.longitude,
                                        "accuracy": loc.horizontalAccuracy, "captured_at": iso.string(from: loc.timestamp)]
            let res = try WorkvueApi.post(endpoint, token: token, apiKey: nil, body: ["action": "sync", "device_id": deviceId, "session_id": sessionId, "points": [point]])
            if (res["config"] as? [String: Any])?["start_allowed"] as? Bool != true { stop() }
        } catch { stop() } // No network, session or authorization means no further GPS collection.
    }
}

@objc(WorkvueLocationPlugin)
class WorkvueLocationPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "WorkvueLocationPlugin"
    let jsName = "WorkvueLocation"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getHealth", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "configure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
    ]
    private let tracker = WorkvueTracker.shared
    private var pending: CAPPluginCall?
    private var askedAlways = false

    private func health() -> [String: Any] {
        var id = WorkvueVault.get("installation.id")
        if id == nil { id = UUID().uuidString.lowercased(); WorkvueVault.set("installation.id", id!) }
        let status = tracker.manager.authorizationStatus
        let permission: String
        switch status {
        case .authorizedAlways: permission = "background"
        case .authorizedWhenInUse: permission = "foreground"
        case .denied, .restricted: permission = "denied"
        default: permission = "required"
        }
        let precise = tracker.manager.accuracyAuthorization == .fullAccuracy
        return ["installationId": id!, "deviceName": "Apple \(UIDevice.current.model)", "permission": permission,
                "running": tracker.running, "pendingCount": 0, "preciseLocation": precise]
    }
    @objc func getHealth(_ call: CAPPluginCall) { DispatchQueue.main.async { call.resolve(self.health()) } }
    @objc func requestPermissions(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let alert = UIAlertController(title: "WORKVUE work location", message: "WORKVUE collects precise location while you are checked in and your organization authorizes field tracking, including when the screen is locked. Your HR administrator and authorized reporting manager can view your work route. Tracking stops after check-out, sign-out or the authorized working window, and iPhone shows its location indicator while it runs. Office attendance only needs While Using the App. You can change this any time in iPhone Settings.", preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Not now", style: .cancel) { _ in call.resolve(self.health()) })
            alert.addAction(UIAlertAction(title: "Continue", style: .default) { _ in self.ask(call) })
            self.bridge?.viewController?.present(alert, animated: true)
        }
    }
    private func ask(_ call: CAPPluginCall) {
        let m = tracker.manager
        pending = call; askedAlways = false
        tracker.authChanged = { [weak self] in
            guard let self = self, let c = self.pending else { return }
            if m.authorizationStatus == .authorizedWhenInUse && !self.askedAlways {
                self.askedAlways = true; m.requestAlwaysAuthorization()
                // iOS may defer or skip the Always prompt; never wait forever.
                DispatchQueue.main.asyncAfter(deadline: .now() + 8) { if self.pending === c { self.pending = nil; c.resolve(self.health()) } }
                return
            }
            if m.authorizationStatus != .notDetermined { self.pending = nil; c.resolve(self.health()) }
        }
        switch m.authorizationStatus {
        case .notDetermined: m.requestWhenInUseAuthorization()
        case .authorizedWhenInUse: askedAlways = true; m.requestAlwaysAuthorization()
            DispatchQueue.main.asyncAfter(deadline: .now() + 8) { if self.pending === call { self.pending = nil; call.resolve(self.health()) } }
        default: pending = nil; call.resolve(health())
        }
    }
    @objc func configure(_ call: CAPPluginCall) {
        let endpoint = call.getString("endpoint") ?? ""
        guard WorkvueApi.trustedEndpoint(endpoint), let host = URL(string: endpoint)?.host else { return call.reject("Workspace is not approved in this iPhone release") }
        let config: [String: Any] = ["endpoint": endpoint, "deviceId": call.getString("deviceId") ?? "", "sessionKey": "\(host)/wv-native-session",
                                     "authUrl": call.getString("authUrl") ?? "", "publicKey": call.getString("publicKey") ?? ""]
        guard let data = try? JSONSerialization.data(withJSONObject: config), WorkvueVault.set("tracking.config", String(data: data, encoding: .utf8) ?? "") else {
            return call.reject("Could not configure work location")
        }
        call.resolve()
    }
    @objc func start(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.tracker.manager.authorizationStatus == .authorizedAlways else { return call.reject("Background location permission required: choose Always in iPhone Settings") }
            guard self.tracker.manager.accuracyAuthorization == .fullAccuracy else { return call.reject("Turn on Precise Location for WORKVUE in iPhone Settings") }
            self.tracker.start(); call.resolve()
        }
    }
    @objc func stop(_ call: CAPPluginCall) { tracker.stop(); call.resolve() }
}
