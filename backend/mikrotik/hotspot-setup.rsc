# MikroTik Hotspot Configuration Script
# Complete setup for RADIUS-based authentication
# Replace YOUR_SERVER_IP and YOUR_RADIUS_SECRET with actual values

# ============================================
# STEP 1: Configure RADIUS Server
# ============================================

/radius
# Add RADIUS server for authentication and accounting
add service=hotspot,login \
    address=YOUR_SERVER_IP \
    secret=YOUR_RADIUS_SECRET \
    auth-port=1812 \
    acct-port=1813 \
    timeout=3s \
    comment="ISP Billing RADIUS"

# Add RADIUS server for CoA (Change of Authorization)
add service=hotspot \
    address=YOUR_SERVER_IP \
    secret=YOUR_RADIUS_SECRET \
    coa-port=1700 \
    comment="ISP Billing CoA"

# Enable Vendor-Specific Attributes (VSA)
/radius
set [find] use-vendor-id=yes

# ============================================
# STEP 2: Create Address Pool
# ============================================

/ip pool
add name=hotspot-pool \
    ranges=192.168.10.2-192.168.10.254 \
    comment="Hotspot Client Pool"

# ============================================
# STEP 3: Configure Hotspot Profile
# ============================================

/ip hotspot profile
# Create or modify profile
set [find name=hsprof1] \
    use-radius=yes \
    radius-accounting=yes \
    radius-interim-update=5m \
    nas-port-type=wireless-802.11 \
    login-by=mac,http-chap,http-pap \
    split-user-domain=no \
    radius-default-domain="" \
    radius-location-id="" \
    radius-location-name=""

# Optional: Create new profile
# add name=radius-profile \
#     use-radius=yes \
#     radius-accounting=yes \
#     radius-interim-update=5m \
#     login-by=mac,http-chap,http-pap

# ============================================
# STEP 4: Setup Hotspot Server
# ============================================

/ip hotspot
# Modify existing or add new
add name=hotspot1 \
    interface=ether3 \
    address-pool=hotspot-pool \
    profile=hsprof1 \
    idle-timeout=none \
    keepalive-timeout=none \
    addresses-per-mac=1 \
    disabled=no

# ============================================
# STEP 5: Configure Hotspot Network
# ============================================

/ip hotspot network
add address=192.168.10.0/24 \
    gateway=192.168.10.1 \
    dns-server=8.8.8.8,8.8.4.4 \
    comment="Hotspot Network"

# ============================================
# STEP 6: Setup IP Address
# ============================================

/ip address
add address=192.168.10.1/24 \
    interface=ether3 \
    network=192.168.10.0 \
    comment="Hotspot Gateway"

# ============================================
# STEP 7: Configure Walled Garden
# ============================================

/ip hotspot walled-garden
# Allow DNS queries
add action=allow \
    dst-port=53 \
    protocol=udp \
    comment="Allow DNS"

# Allow M-Pesa/Payment Gateway
add dst-host=*.safaricom.co.ke \
    comment="M-Pesa Payment Gateway"

add dst-host=yourdomain.com \
    comment="Your Payment Portal"

# Allow NTP for time sync
add dst-port=123 \
    protocol=udp \
    comment="Allow NTP"

# ============================================
# STEP 8: Configure User Profile
# ============================================

/ip hotspot user profile
set default \
    add-mac-cookie=yes \
    mac-cookie-timeout=3d \
    keepalive-timeout=2m \
    idle-timeout=none \
    session-timeout=1d \
    status-autorefresh=1m \
    transparent-proxy=no

# ============================================
# STEP 9: Configure Queue Types (Optional)
# ============================================

/queue type
add name=pcq-download \
    kind=pcq \
    pcq-rate=0 \
    pcq-classifier=dst-address

add name=pcq-upload \
    kind=pcq \
    pcq-rate=0 \
    pcq-classifier=src-address

# ============================================
# STEP 10: Setup Simple Queue Tree (Optional)
# ============================================

# This will be controlled by RADIUS attributes
# But you can set default queues here

# ============================================
# STEP 11: Logging Configuration
# ============================================

/system logging
add topics=radius,debug \
    prefix="RADIUS" \
    action=memory

add topics=hotspot,info \
    prefix="HOTSPOT" \
    action=memory

# ============================================
# STEP 12: SNMP Configuration (Optional)
# ============================================

/snmp
set enabled=yes \
    contact="admin@yourdomain.com" \
    location="Main Office"

/snmp community
set [find name=public] addresses=YOUR_SERVER_IP/32

# ============================================
# STEP 13: Firewall Rules
# ============================================

/ip firewall filter
# Allow RADIUS traffic from server
add chain=input \
    protocol=udp \
    src-address=YOUR_SERVER_IP \
    dst-port=1812,1813,1700 \
    action=accept \
    comment="Allow RADIUS from server"

# Allow established and related connections
add chain=input \
    connection-state=established,related \
    action=accept

# Allow hotspot network
add chain=input \
    src-address=192.168.10.0/24 \
    action=accept

# ============================================
# STEP 14: NAT Configuration
# ============================================

/ip firewall nat
add chain=srcnat \
    src-address=192.168.10.0/24 \
    out-interface=ether1 \
    action=masquerade \
    comment="Hotspot NAT"

# ============================================
# STEP 15: System Identity
# ============================================

/system identity
set name="ISP-Hotspot-Router"

# ============================================
# STEP 16: NTP Client
# ============================================

/system ntp client
set enabled=yes \
    primary-ntp=0.pool.ntp.org \
    secondary-ntp=1.pool.ntp.org

# ============================================
# Verification Commands
# ============================================

# Test RADIUS connectivity
# /radius incoming print

# Check active hotspot users
# /ip hotspot active print

# View hotspot logs
# /log print where topics~"hotspot"

# View RADIUS logs
# /log print where topics~"radius"

# Monitor RADIUS packets
# /tool sniffer quick port=1812,1813

# ============================================
# Notes:
# ============================================
# 1. Replace YOUR_SERVER_IP with your RADIUS server IP
# 2. Replace YOUR_RADIUS_SECRET with your shared secret
# 3. Adjust interface names (ether1, ether3) to match your setup
# 4. Modify IP ranges as needed
# 5. Test configuration before deploying to production
# 6. Ensure server firewall allows RADIUS ports from router IP

# ============================================
# Backup Configuration
# ============================================
# /system backup save name=before-hotspot-setup
