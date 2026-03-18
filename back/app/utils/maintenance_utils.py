from .email_utils import send_mileage_limit_alert

def check_all_maintenance_alerts(vehicle):
    """
    Checks all maintenance intervals for the vehicle and sends alerts if thresholds are crossed.
    Returns True if any alert was triggered (and vehicle state modified), False otherwise.
    """
    # Mapping: key -> (interval_col, last_col, alert_col)
    maintenance_map = [
        ('vidange', 'vidange_interval_km', 'last_vidange_km', 'vidange_alert_sent'),
        ('filtre', 'filtre_interval_km', 'last_filtre_km', 'filtre_alert_sent'),
        ('filtre_air', 'filtre_air_interval_km', 'last_filtre_air_km', 'filtre_air_alert_sent'),
        ('filtre_carburant', 'filtre_carburant_interval_km', 'last_filtre_carburant_km', 'filtre_carburant_alert_sent'),
        ('filtre_habitacle', 'filtre_habitacle_interval_km', 'last_filtre_habitacle_km', 'filtre_habitacle_alert_sent'),
        ('freins', 'freins_interval_km', 'last_freins_km', 'freins_alert_sent'),
        ('amortisseur', 'amortisseur_interval_km', 'last_amortisseur_km', 'amortisseur_alert_sent'),
        ('pneus', 'pneus_interval_km', 'last_pneus_km', 'pneus_alert_sent'),
        ('distribution', 'distribution_interval_km', 'last_distribution_km', 'distribution_alert_sent'),
        ('liquide_refroidissement', 'liquide_refroidissement_interval_km', 'last_liquide_refroidissement_km', 'liquide_refroidissement_alert_sent'),
        ('pont', 'pont_interval_km', 'last_pont_km', 'pont_alert_sent'),
    ]

    dirty = False
    current_km = vehicle.kilometrage_actuel or 0

    for key, interval_col, last_col, alert_col in maintenance_map:
        # Safely get attributes (handle potential missing columns if migration failed, though it shouldn't)
        if not hasattr(vehicle, interval_col) or not hasattr(vehicle, last_col) or not hasattr(vehicle, alert_col):
            continue

        interval = getattr(vehicle, interval_col)
        last_km = getattr(vehicle, last_col) or 0
        alert_sent = getattr(vehicle, alert_col)

        # Convert to int if needed (sometimes they might be none or strings)
        try:
            interval = int(interval) if interval is not None else 0
            last_km = int(last_km) if last_km is not None else 0
        except ValueError:
            interval = 0
            last_km = 0

        if interval > 0 and not alert_sent:
            next_due = last_km + interval
            if current_km >= next_due:
                print(f"[MAINTENANCE ALERT] Triggering alert for {vehicle.immatriculation} - {key} (Current: {current_km}, Due: {next_due})")
                if send_mileage_limit_alert(vehicle, key, current_km, next_due):
                    setattr(vehicle, alert_col, True)
                    dirty = True
    
    return dirty
