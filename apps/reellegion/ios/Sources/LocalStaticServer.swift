import Foundation
import Network

final class LocalStaticServer {
    private let root: URL
    private let queue = DispatchQueue(label: "com.laura.reellegion.loopback")
    private var listener: NWListener?
    private static let mime = [
        "html": "text/html; charset=utf-8", "js": "text/javascript", "mjs": "text/javascript",
        "css": "text/css", "json": "application/json", "png": "image/png", "webp": "image/webp",
        "jpg": "image/jpeg", "jpeg": "image/jpeg", "svg": "image/svg+xml", "txt": "text/plain",
        "woff2": "font/woff2", "wav": "audio/wav"
    ]

    init(root: URL) {
        self.root = root.standardizedFileURL.resolvingSymlinksInPath()
    }

    func start(port: UInt16 = 18416, completion: @escaping (URL?) -> Void) {
        queue.async { self.listen(port, completion) }
    }

    private func listen(_ port: UInt16, _ completion: @escaping (URL?) -> Void) {
        listener?.cancel()
        let params = NWParameters.tcp
        params.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: NWEndpoint.Port(rawValue: port)!)
        params.allowLocalEndpointReuse = true
        do {
            let next = try NWListener(using: params)
            listener = next
            next.newConnectionHandler = { [weak self] in self?.accept($0) }
            next.stateUpdateHandler = { [weak self, weak next] state in
                guard let self, let next, self.listener === next else { return }
                switch state {
                case .ready:
                    guard let number = next.port?.rawValue else { completion(nil); return }
                    completion(URL(string: "http://127.0.0.1:\(number)/index.html"))
                case .failed:
                    next.cancel()
                    if port != 0 { self.listen(0, completion) } else { completion(nil) }
                default: break
                }
            }
            next.start(queue: queue)
        } catch {
            if port != 0 { listen(0, completion) } else { completion(nil) }
        }
    }

    private func accept(_ connection: NWConnection) {
        connection.start(queue: queue)
        queue.asyncAfter(deadline: .now() + 10) { connection.cancel() }
        receive(connection, Data())
    }

    private func receive(_ connection: NWConnection, _ previous: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 16384) { [weak self] part, _, done, error in
            guard let self, let part, error == nil else { connection.cancel(); return }
            let data = previous + part
            guard data.count <= 32768 else { connection.cancel(); return }
            if data.range(of: Data("\r\n\r\n".utf8)) == nil {
                if done { connection.cancel() } else { self.receive(connection, data) }
                return
            }
            let fields = String(decoding: data.prefix(while: { $0 != 13 }), as: UTF8.self).split(separator: " ")
            var status = "404 Not Found", mime = "text/plain", body = Data()
            if fields.count == 3, fields[0] == "GET", fields[1].first == "/",
               let path = fields[1].split(separator: "?").first?.removingPercentEncoding,
               !path.contains("\0") {
                let target = self.root.appendingPathComponent(path == "/" ? "index.html" : path)
                    .standardizedFileURL.resolvingSymlinksInPath()
                if target.path.hasPrefix(self.root.path + "/"),
                   let type = Self.mime[target.pathExtension.lowercased()],
                   let bytes = try? Data(contentsOf: target) {
                    status = "200 OK"
                    body = bytes
                    mime = type
                }
            }
            let header = "HTTP/1.1 \(status)\r\nContent-Type: \(mime)\r\nContent-Length: \(body.count)\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
            connection.send(content: Data(header.utf8) + body, completion: .contentProcessed { _ in connection.cancel() })
        }
    }
    deinit { listener?.cancel() }
}
