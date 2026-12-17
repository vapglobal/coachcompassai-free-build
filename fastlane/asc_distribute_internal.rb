# asc_distribute_internal.rb — attach the just-uploaded TestFlight build to every
# CoachCompass beta group (internal and external). Called by .github/workflows/ios-testflight.yml
# AFTER `fastlane ios beta`; ALWAYS exits 0 (distribution must never fail a green build).

require "base64"
require "json"
require "net/http"
require "openssl"
require "uri"

BUNDLE_ID = "ai.coachcompass.app"
API_BASE  = "https://api.appstoreconnect.apple.com"

KEY_ID    = ENV["ASC_KEY_ID"].to_s
ISSUER_ID = ENV["ASC_ISSUER_ID"].to_s
BUILD_NO  = ENV["BUILD_NUMBER"].to_s
KEY_PATH  = File.expand_path("~/private_keys/AuthKey.p8")

def bail(msg)
  puts "::warning::asc_distribute_internal: #{msg} — attach build #{BUILD_NO} " \
       "to the internal group manually in App Store Connect if needed."
  exit 0
end

bail("ASC_KEY_ID / ASC_ISSUER_ID / BUILD_NUMBER not set") if KEY_ID.empty? || ISSUER_ID.empty? || BUILD_NO.empty?
bail("API key file missing at #{KEY_PATH}") unless File.exist?(KEY_PATH)

def b64url(bytes)
  Base64.urlsafe_encode64(bytes).delete("=")
end

def mint_token
  header  = { alg: "ES256", kid: KEY_ID, typ: "JWT" }
  now     = Time.now.to_i
  payload = { iss: ISSUER_ID, iat: now, exp: now + 19 * 60, aud: "appstoreconnect-v1" }
  signing_input = "#{b64url(JSON.generate(header))}.#{b64url(JSON.generate(payload))}"
  key = OpenSSL::PKey.read(File.read(KEY_PATH))
  der = key.sign(OpenSSL::Digest.new("SHA256"), signing_input)
  r, s = OpenSSL::ASN1.decode(der).value.map { |i| i.value.to_s(2).rjust(32, "\x00") }
  "#{signing_input}.#{b64url(r + s)}"
end

TOKEN = mint_token

def api(method, path, body = nil)
  uri  = URI("#{API_BASE}#{path}")
  http = Net::HTTP.new(uri.host, uri.port)
  http.use_ssl = true
  http.read_timeout = 60
  klass = { get: Net::HTTP::Get, post: Net::HTTP::Post, patch: Net::HTTP::Patch }.fetch(method)
  req = klass.new(uri)
  req["Authorization"] = "Bearer #{TOKEN}"
  req["Content-Type"]  = "application/json"
  req.body = JSON.generate(body) if body
  resp = http.request(req)
  parsed = resp.body.to_s.empty? ? {} : JSON.parse(resp.body) rescue {}
  [resp.code.to_i, parsed]
rescue StandardError => e
  [0, { "error" => e.message }]
end

# 2. Find this build and attach it to the group
code, resp = api(:get, "/v1/apps?filter[bundleId]=#{BUNDLE_ID}&limit=1")
app_id = resp.dig("data", 0, "id")
bail("could not resolve app id (HTTP #{code})") unless app_id

# Groups come from this app, never a hard-coded id: a fixed id from another app
# returned 409 on every attach, so builds 5-20 never reached a tester (2026-11-02).
code, resp = api(:get, "/v1/apps/#{app_id}/betaGroups?limit=50")
groups = (resp["data"] || []).map { |g| [g["id"], g.dig("attributes", "name")] }
bail("no beta groups on app #{app_id} (HTTP #{code})") if groups.empty?
pending = groups.dup

10.times do |attempt|
  code, resp = api(:get, "/v1/builds?filter[app]=#{app_id}&filter[version]=#{BUILD_NO}&sort=-uploadedDate&limit=1")
  build = resp.dig("data", 0)
  if build
    state = build.dig("attributes", "processingState")
    puts "attempt #{attempt + 1}: build #{BUILD_NO} found (#{build['id']}), state=#{state}"
    pending.reject! do |gid, name|
      code, resp = api(:post, "/v1/betaGroups/#{gid}/relationships/builds",
                       { data: [{ type: "builds", id: build["id"] }] })
      ok = [200, 201, 204].include?(code)
      puts(ok ? "Build #{BUILD_NO} attached to #{name}." :
                "#{name}: attach not accepted yet (HTTP #{code}) #{resp.dig('errors', 0, 'detail')}")
      ok
    end
    exit 0 if pending.empty?
  else
    puts "attempt #{attempt + 1}: build #{BUILD_NO} not visible in ASC yet (HTTP #{code})"
  end
  sleep 60
end

bail("build #{BUILD_NO} could not be attached within the polling window")
