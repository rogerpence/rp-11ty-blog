---
layout: base.njk
title: Links
---

<div>
{% for link in collections.links %}
    <a title="{{link.data.description}}" href="{{link.data.url}}">{{link.data.url}}</a>
{% endfor %}
</div>    