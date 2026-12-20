import Foundation
import Network

final class Loopback {
    static let port: UInt16 = 49173
    private let queue = DispatchQueue(label: "com.laura.hexvial.loopback")
    private var listener: NWListener?
    private let root = Bundle.main.resourceURL!.appendingPathComponent("hexvial", isDirectory: true).standardizedFileURL

    func start(_ ready: @escaping () -> Void) throws {
        let parameters = NWParameters.tcp
        parameters.allowLocalEndpointReuse = true
        parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: NWEndpoint.Port(rawValue: Self.port)!)
        let server = try NWListener(using: parameters)
        listener = server
        server.stateUpdateHandler = { state in
            if case .ready = state { DispatchQueue.main.async { ready() } }
            if case .failed(let error) = state { NSLog("Loopback unavailable %@", error.localizedDescription) }
        }
        server.newConnectionHandler = { [weak self] connection in
            guard let self else { return }
            connection.start(queue: self.queue)
            self.receive(connection, Data())
        }
        server.start(queue: queue)
    }

    private func receive(_ connection: NWConnection, _ previous: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 8192) { [weak self] chunk, _, complete, error in
            guard let self, let chunk, error == nil else { connection.cancel(); return }
            let buffer = previous + chunk
            guard buffer.count <= 16384 else { connection.cancel(); return }
            guard let header = String(data: buffer, encoding: .utf8),
                  header.contains("\r\n\r\n") else {
                if complete { connection.cancel() } else { self.receive(connection, buffer) }
                return
            }
            let fields = header.prefix(while: { !$0.isNewline }).split(separator: " ")
            guard fields.count == 3, fields[0] == "GET",
                  let path = String(fields[1].prefix(while: { $0 != "?" })).removingPercentEncoding else { connection.cancel(); return }
            let name = path == "/" ? "index.html" : String(path.dropFirst())
            let file = self.root.appendingPathComponent(name).standardizedFileURL
            let types = ["html":"text/html; charset=utf-8", "js":"application/javascript; charset=utf-8",
                         "css":"text/css; charset=utf-8", "png":"image/png", "webp":"image/webp", "svg":"image/svg+xml"]
            let permitted = file.path.hasPrefix(self.root.path + "/") && types[file.pathExtension] != nil
            let body = permitted ? (try? Data(contentsOf: file)) : nil
            let mime = types[file.pathExtension] ?? "text/plain"
            let status = body == nil ? "404 Not Found" : "200 OK"
            let response = "HTTP/1.1 \(status)\r\nContent-Type: \(mime)\r\nContent-Length: \(body?.count ?? 0)\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
            connection.send(content: Data(response.utf8) + (body ?? Data()), completion: .contentProcessed { _ in connection.cancel() })
        }
    }
    func stop() { listener?.cancel(); listener = nil }
    deinit { stop() }
}
