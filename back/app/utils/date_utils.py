from datetime import date, datetime

def format_full_date_fr(d):
    """
    Formatte une date ou un datetime en format : "Jour JJ Mois AAAA"
    Exemple : "Mardi 09 mars 2026"
    """
    if not d:
        return "N/A"
        
    if isinstance(d, datetime):
        d = d.date()
        
    days = [
        "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"
    ]
    months = [
        "janvier", "février", "mars", "avril", "mai", "juin", 
        "juillet", "août", "septembre", "octobre", "novembre", "décembre"
    ]
    
    # weekday() returns 0 for Monday, 6 for Sunday
    day_name = days[d.weekday()]
    day_num = d.day
    month_name = months[d.month - 1]
    year = d.year
    
    # Format day with leading zero if needed
    day_str = str(day_num).zfill(2)
    
    return f"{day_name} {day_str} {month_name} {year}"
