import os
import time
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

# Atom Feed Namespace
NAMESPACES = {'atom': 'http://www.w3.org/2005/Atom'}
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache for parsed feed data
feed_cache = {
    "data": None,
    "last_fetched": 0
}
CACHE_DURATION_SECONDS = 600  # 10 minutes cache

def parse_release_notes(xml_content):
    """
    Parses the Atom feed XML and extracts entries.
    Splits the HTML content of each entry by <h3> tags to separate individual updates.
    """
    root = ET.fromstring(xml_content)
    entries = []
    
    for entry in root.findall('atom:entry', NAMESPACES):
        # Extract title (usually the date, e.g., "June 25, 2026")
        title_elem = entry.find('atom:title', NAMESPACES)
        date_str = title_elem.text.strip() if title_elem is not None else "Unknown Date"
        
        # Extract updated timestamp
        updated_elem = entry.find('atom:updated', NAMESPACES)
        updated_str = updated_elem.text.strip() if updated_elem is not None else ""
        
        # Find link
        link_href = ""
        for link in entry.findall('atom:link', NAMESPACES):
            if link.get('rel') == 'alternate' or not link.get('rel'):
                link_href = link.get('href', '')
                if link_href:
                    break
        
        # Extract id
        id_elem = entry.find('atom:id', NAMESPACES)
        entry_id = id_elem.text.strip() if id_elem is not None else ""
        
        # Extract HTML content
        content_elem = entry.find('atom:content', NAMESPACES)
        content_html = content_elem.text if content_elem is not None else ""
        
        # Parse the HTML content and split it by <h3> tags
        notes = []
        if content_html:
            soup = BeautifulSoup(content_html, 'html.parser')
            current_type = "Update"
            current_elements = []
            
            for element in soup.contents:
                # Some items in contents might be string representations or tags.
                # Check if it's a tag and has name 'h3'
                if getattr(element, 'name', None) == 'h3':
                    # If we already have accumulated elements, save them before starting the new section
                    if current_elements:
                        notes.append({
                            "type": current_type,
                            "content_html": "".join(str(e) for e in current_elements).strip()
                        })
                        current_elements = []
                    current_type = element.get_text().strip()
                else:
                    current_elements.append(element)
            
            # Save the final section
            if current_elements or current_type != "Update":
                notes.append({
                    "type": current_type,
                    "content_html": "".join(str(e) for e in current_elements).strip()
                })
        else:
            notes.append({
                "type": "Update",
                "content_html": "<p>No detailed release notes available for this update.</p>"
            })
            
        entries.append({
            "id": entry_id,
            "date": date_str,
            "updated": updated_str,
            "link": link_href,
            "notes": notes
        })
        
    return entries

def fetch_feed_data():
    """
    Fetches the BigQuery release notes XML feed and parses it.
    """
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    }
    response = requests.get(FEED_URL, headers=headers, timeout=15)
    response.raise_for_status()
    return parse_release_notes(response.content)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('force', 'false').lower() == 'true'
    now = time.time()
    
    if force_refresh or not feed_cache["data"] or (now - feed_cache["last_fetched"] > CACHE_DURATION_SECONDS):
        try:
            feed_cache["data"] = fetch_feed_data()
            feed_cache["last_fetched"] = now
            return jsonify({
                "success": True,
                "source": "network",
                "data": feed_cache["data"],
                "last_fetched": feed_cache["last_fetched"]
            })
        except Exception as e:
            # If network fetch fails but we have cached data, fall back to cache
            if feed_cache["data"]:
                return jsonify({
                    "success": True,
                    "source": "cache_fallback",
                    "error": f"Failed to fetch from live feed, showing cached data. Error: {str(e)}",
                    "data": feed_cache["data"],
                    "last_fetched": feed_cache["last_fetched"]
                })
            return jsonify({
                "success": False,
                "error": f"Failed to fetch release notes: {str(e)}"
            }), 500
    
    return jsonify({
        "success": True,
        "source": "cache",
        "data": feed_cache["data"],
        "last_fetched": feed_cache["last_fetched"]
    })

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
