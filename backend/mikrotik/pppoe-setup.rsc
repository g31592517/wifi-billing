# MikroTik PPPoE Server Configuration with RADIUS
# For ADSL/FTTH ISP deployments

# ============================================
# STEP 1: Configure RADIUS Server
# ============================================

/radius
add service=ppp \
    address=YOUR_SERVER_IP \
    secret=YOUR_RADIUS_SECRET \
    auth-port=1812 \
    acct-port=1813 \
    timeout=3s \
    comment="PPPoE RADIUS Server"

# Enable VSA
/radius
set [find] use-vendor-id=yes

# ============================================
# STEP 2: Create IP Pools
# ============================================

/ip pool
add name=pppoe-pool \
    ranges=10.0.0.2-10.0.255.254 \
    comment="PPPoE Client Pool"

# ============================================
# STEP 3: Create PPPoE Server Profile
# ============================================

/ppp profile
add name=radius-profile \
    use-compression=no \
    use-encryption=no \
    use-mpls=no \
    use-upnp=no \
    local-address=10.0.0.1 \
    remote-address=pppoe-pool \
    dns-server=8.8.8.8,8.8.4.4 \
    only-one=yes \
    change-tcp-mss=yes \
    use-radius=yes \
    comment="PPPoE RADIUS Profile"

# ============================================
# STEP 4: Setup PPPoE Server
# ============================================

/interface pppoe-server server
add service-name=ISP-PPPoE \
    interface=ether2 \
    default-profile=radius-profile \
    authentication=pap,chap,mschap1,mschap2 \
    keepalive-timeout=60 \
    one-session-per-host=yes \
    max-sessions=1000 \
    disabled=no

# ============================================
# STEP 5: Configure Secrets (for testing)
# ============================================

# Note: In production, all auth will be via RADIUS
# This is just for testing
/ppp secret
add name=testuser \
    password=test123 \
    service=pppoe \
    profile=radius-profile \
    comment="Test Account"

# ============================================
# STEP 6: Firewall Rules
# ============================================

/ip firewall filter
# Allow PPPoE control packets
add chain=input \
    protocol=pppoe-discovery \
    action=accept \
    comment="Allow PPPoE Discovery"

# Allow RADIUS from server
add chain=input \
    protocol=udp \
    src-address=YOUR_SERVER_IP \
    dst-port=1812,1813,1700 \
    action=accept \
    comment="Allow RADIUS"

# Allow established connections
add chain=input \
    connection-state=established,related \
    action=accept

# Allow PPP clients
add chain=input \
    in-interface=pppoe-radius-profile \
    action=accept

# ============================================
# STEP 7: NAT Configuration
# ============================================

/ip firewall nat
add chain=srcnat \
    out-interface=ether1 \
    src-address=10.0.0.0/8 \
    action=masquerade \
    comment="PPPoE NAT"

# ============================================
# STEP 8: Queue Configuration
# ============================================

# Queue will be controlled by RADIUS Mikrotik-Rate-Limit attribute
# But you can set default queues

/queue type
add name=pcq-download-default \
    kind=pcq \
    pcq-rate=0 \
    pcq-classifier=dst-address

add name=pcq-upload-default \
    kind=pcq \
    pcq-rate=0 \
    pcq-classifier=src-address

# ============================================
# STEP 9: Monitoring
# ============================================

/system logging
add topics=pppoe,info \
    prefix="PPPOE" \
    action=memory

add topics=radius,debug \
    prefix="RADIUS" \
    action=memory

# ============================================
# Verification Commands
# ============================================

# View active PPPoE sessions
# /ppp active print

# View PPPoE server status
# /interface pppoe-server server print

# Monitor RADIUS
# /log print where topics~"radius"

# Monitor PPPoE connections
# /log print where topics~"pppoe"

# Check queue rules
# /queue simple print

# ============================================
# Notes:
# ============================================
# 1. Replace YOUR_SERVER_IP with RADIUS server IP
# 2. Replace YOUR_RADIUS_SECRET with shared secret
# 3. Adjust interface (ether1, ether2) to match setup
# 4. Modify IP pools as needed
# 5. Service name should match client configuration
