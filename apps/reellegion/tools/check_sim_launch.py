"""Select an available iPhone or measure a simulator launch screenshot."""
import argparse
import json
import re
import subprocess
from PIL import Image, ImageStat


def newest(devices):
    choices = []
    for runtime, rows in devices.items():
        if '.iOS-' not in runtime:
            continue
        version = tuple(map(int, re.findall(r'\d+', runtime.split('.iOS-')[-1])))
        for device in rows:
            name = device['name']
            if not name.startswith('iPhone') or not device.get('isAvailable', True):
                continue
            model = tuple(map(int, re.findall(r'\d+', name)))
            choices.append((version, model, 'Pro' in name, device['state'] == 'Booted',
                            device['udid'], device['state']))
    if not choices:
        raise ValueError('No available iPhone simulator')
    return max(choices)[-2:]


def measure(path, viewport=None):
    with Image.open(path) as src:
        rgb = src.convert('RGB')
    # Headless simctl can capture portrait pixels for a landscape WKWebView.
    if viewport is not None:
        if not re.fullmatch(r'[1-9][0-9]*x[1-9][0-9]*', viewport):
            raise ValueError(f'Expected viewport WxH, got {viewport!r}')
        width, height = map(int, viewport.split('x'))
        if width <= height:
            raise ValueError(f'Expected landscape viewport, got {viewport}')
    elif rgb.width <= rgb.height:
        raise ValueError(f'Expected landscape screenshot, got {rgb.width}x{rgb.height}')
    n = rgb.width * rgb.height
    # Per-channel spatial variance rejects solid colors, including saturated ones.
    std = (sum(ImageStat.Stat(rgb).var) / 3) ** 0.5
    histogram = rgb.getcolors(n)
    white = sum(count for count, color in histogram if min(color) >= 245) / n
    stats = dict(width=rgb.width, height=rgb.height, nearWhiteRatio=white, rgbStd=std, uniqueColors=len(histogram))
    if viewport is not None:
        stats['viewport'] = viewport
    if white >= .80 or std <= 18 or len(histogram) <= 64:
        raise ValueError(f'Launch image failed: {stats}')
    return stats


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--device', action='store_true')
    parser.add_argument('--viewport', metavar='WxH', help='Live WKWebView bounds in points')
    parser.add_argument('image', nargs='?')
    args = parser.parse_args()
    if args.device:
        raw = subprocess.check_output(['xcrun', 'simctl', 'list', 'devices', 'available', '--json'])
        print(*newest(json.loads(raw)['devices']))
    elif args.image:
        print(json.dumps(measure(args.image, args.viewport)))
    else:
        parser.error('Supply --device or a PNG')
